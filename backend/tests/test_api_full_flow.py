import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.db.mongodb import get_db, mongo_manager
from app.db.seed import seed_database
from app.main import app


@pytest_asyncio.fixture
async def client():
    await mongo_manager.connect(uri_override="local", persist_local=False)
    await seed_database(get_db())
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac
    await mongo_manager.close()


@pytest.mark.asyncio
async def test_health_and_seeded_lessons(client: AsyncClient):
    res = await client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"

    lessons_res = await client.get("/api/lessons")
    assert lessons_res.status_code == 200
    lessons = lessons_res.json()
    assert len(lessons) == 6
    categories = {l["category"] for l in lessons}
    assert categories == {
        "Human Anatomy",
        "Solar System",
        "Physics",
        "Chemistry",
        "Engineering",
        "Biology",
    }

    heart_res = await client.get("/api/lessons/human-heart")
    assert heart_res.status_code == 200
    assert len(heart_res.json()["hotspots"]) >= 4


@pytest.mark.asyncio
async def test_auth_register_login_and_profile(client: AsyncClient):
    # Register new student
    reg = await client.post(
        "/api/auth/register",
        json={
            "name": "Priya Sharma",
            "email": "priya@eduar.ai",
            "password": "securepassword",
            "grade_level": "Undergraduate STEM",
            "learning_goal": "Ace organic chemistry & anatomy",
        },
    )
    assert reg.status_code == 201
    reg_data = reg.json()
    assert reg_data["access_token"]
    assert reg_data["user"]["email"] == "priya@eduar.ai"
    token = reg_data["access_token"]

    # Duplicate email returns 409
    dup = await client.post(
        "/api/auth/register",
        json={
            "name": "Priya Duplicate",
            "email": "priya@eduar.ai",
            "password": "securepassword",
        },
    )
    assert dup.status_code == 409

    # Wrong password returns 401
    bad_login = await client.post(
        "/api/auth/login",
        json={"email": "priya@eduar.ai", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Valid login
    login_res = await client.post(
        "/api/auth/login",
        json={"email": "priya@eduar.ai", "password": "securepassword"},
    )
    assert login_res.status_code == 200

    # Profile update persisted in MongoDB
    headers = {"Authorization": f"Bearer {token}"}
    patch_res = await client.patch(
        "/api/users/profile",
        headers=headers,
        json={"name": "Priya S.", "grade_level": "Medical / Pre-Med", "preferred_theme": "light"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["name"] == "Priya S."
    assert patch_res.json()["grade_level"] == "Medical / Pre-Med"

    me_res = await client.get("/api/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["preferred_theme"] == "light"


@pytest.mark.asyncio
async def test_ai_tutor_quiz_and_progress_end_to_end(client: AsyncClient):
    # Sign in with seeded demo student
    login = await client.post(
        "/api/auth/login",
        json={"email": "demo@eduar.ai", "password": "student123"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. AI Tutor chat with selected 3D hotspot context
    chat_res = await client.post(
        "/api/ai/chat",
        headers=headers,
        json={
            "lesson_slug": "human-heart",
            "component_id": "left-ventricle",
            "component_label": "Left Ventricle",
            "question": "Why is the left ventricle wall so thick?",
            "mode": "simple",
        },
    )
    assert chat_res.status_code == 200
    chat_data = chat_res.json()
    assert len(chat_data["reply"]) > 20
    assert isinstance(chat_data["suggested_questions"], list)

    # Verify chat history persisted
    hist_res = await client.get("/api/ai/history/human-heart", headers=headers)
    assert hist_res.status_code == 200
    assert len(hist_res.json()["messages"]) == 2

    # 2. Generate Interactive Quiz
    gen_res = await client.post(
        "/api/quizzes/generate",
        headers=headers,
        json={"lesson_slug": "jet-turbine", "difficulty": "Intermediate", "num_questions": 4},
    )
    assert gen_res.status_code == 200
    quiz = gen_res.json()
    assert len(quiz["questions"]) == 4

    # Submit Quiz answers (mix of choices)
    answers = [{"question_id": q["id"], "selected_index": 1} for q in quiz["questions"]]
    submit_res = await client.post(
        "/api/quizzes/submit",
        headers=headers,
        json={"quiz_id": quiz["quiz_id"], "lesson_slug": "jet-turbine", "answers": answers},
    )
    assert submit_res.status_code == 200
    graded = submit_res.json()
    assert graded["total_questions"] == 4
    assert len(graded["feedback"]) == 4
    assert all(len(item["explanation"]) > 10 for item in graded["feedback"])

    # 3. Record AR Lesson activity & completion
    act_res = await client.post(
        "/api/progress/lesson",
        headers=headers,
        json={
            "lesson_slug": "jet-turbine",
            "explored_hotspot": "intake-fan",
            "time_spent_delta": 180,
            "mark_completed": True,
        },
    )
    assert act_res.status_code == 200
    assert act_res.json()["xp_awarded"] >= 50

    # 4. Verify Progress Dashboard aggregates all persisted data
    dash_res = await client.get("/api/progress/dashboard", headers=headers)
    assert dash_res.status_code == 200
    dash = dash_res.json()
    assert dash["completed_lessons_count"] >= 3
    assert dash["total_quizzes_taken"] >= 4
    assert len(dash["category_analytics"]) == 6
    assert len(dash["score_trend"]) >= 4


@pytest.mark.asyncio
async def test_custom_uploaded_glb_ai_tutor(client: AsyncClient):
    res = await client.post(
        "/api/ai/chat",
        json={
            "lesson_slug": "custom-1700000000",
            "component_id": "servo-arm",
            "component_label": "Servo Arm",
            "question": "How does this robotic servo arm joint transmit torque?",
            "mode": "simple",
            "custom_context": {
                "title": "6-DOF Robotic Arm",
                "category": "Engineering",
                "description": "Custom uploaded articulated robotic manipulator.",
                "hotspots": [
                    {
                        "id": "servo-arm",
                        "label": "Servo Arm",
                        "short_desc": "Actuated mechanical linkage driven by a brushless servo.",
                    }
                ],
            },
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert "Servo Arm" in body["reply"] or len(body["reply"]) > 20
    assert isinstance(body["key_takeaways"], list)

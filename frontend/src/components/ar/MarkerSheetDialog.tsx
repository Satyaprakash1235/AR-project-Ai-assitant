import { Download, ExternalLink, Printer, QrCode } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Lesson } from '@/types';

interface MarkerSheetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lesson: Lesson;
}

export function MarkerSheetDialog({ open, onOpenChange, lesson }: MarkerSheetDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="info">
              <QrCode className="h-3 w-3" />
              {lesson.marker_code}
            </Badge>
            <Badge variant="secondary">{lesson.category}</Badge>
          </div>
          <DialogTitle>MindAR Tracking Marker — {lesson.title}</DialogTitle>
          <DialogDescription>
            Display this marker on another screen or print the full marker sheet, then point your
            phone or webcam camera at it in AR Camera Mode.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center rounded-2xl border border-border bg-white p-5">
          <img
            src={lesson.marker_image_url}
            alt={`${lesson.title} AR marker`}
            className="h-64 w-64 object-contain"
          />
          <p className="mt-3 font-mono text-xs font-bold text-slate-800">
            {lesson.marker_code} · {lesson.title}
          </p>
        </div>

        <div className="flex flex-wrap justify-between gap-2 pt-2">
          <Button asChild variant="outline" size="sm">
            <a href={lesson.marker_image_url} download={`marker-${lesson.slug}.png`}>
              <Download className="h-4 w-4" />
              Download PNG
            </a>
          </Button>
          <Button asChild variant="glow" size="sm">
            <a href="/markers/printable-markers.html" target="_blank" rel="noreferrer">
              <Printer className="h-4 w-4" />
              Print All 6 Markers
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}


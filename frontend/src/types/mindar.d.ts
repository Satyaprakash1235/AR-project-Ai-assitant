declare module 'mind-ar/dist/mindar-image.prod.js' {
  export class Compiler {
    compileImageTargets(
      images: HTMLImageElement[],
      progressCallback?: (progress: number) => void
    ): Promise<unknown>;
    exportData(): Uint8Array;
  }
}

declare module 'mind-ar/dist/mindar-image-three.prod.js' {
  import type * as THREE from 'three';

  export interface MindARThreeAnchor {
    group: THREE.Group;
    onTargetFound: (() => void) | null;
    onTargetLost: (() => void) | null;
  }

  export class MindARThree {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.Camera;
    video: HTMLVideoElement | null;
    constructor(options: {
      container: HTMLElement;
      imageTargetSrc: string;
      maxTrack?: number;
      uiLoading?: string;
      uiScanning?: string;
      uiError?: string;
      filterMinCF?: number;
      filterBeta?: number;
    });
    addAnchor(targetIndex: number): MindARThreeAnchor;
    start(): Promise<void>;
    stop(): void;
    switchCamera(): void;
  }
}


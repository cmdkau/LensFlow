export {};

declare global {
  interface Window {
    lensflowDesktop?: {
      setPinned(value: boolean): void;
      hide(): void;
      resizeToWidget(width: number, height: number): void;
      startSnip(): void;
      cancelSnip(): void;
      completeSnip(imageDataUrl: string): void;
      onSnipBegin(callback: (capture: { image: string; width: number; height: number }) => void): () => void;
      onSnipCancelled(callback: () => void): () => void;
      onSnipCompleted(callback: (image: string) => void): () => void;
      onSnipError(callback: (message: string) => void): () => void;
    };
  }
}

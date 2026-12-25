declare module 'pdfjs-dist/build/pdf.mjs' {
  export const GlobalWorkerOptions: {workerSrc: string};
  export function getDocument(src: {data: Uint8Array}): {
    promise: Promise<{
      numPages: number;
      getMetadata: () => Promise<{info?: Record<string, unknown>}>;
      getOutline: () => Promise<Array<{title?: string; dest?: unknown}> | null>;
      getDestination: (dest: string) => Promise<unknown[] | null>;
      getPageIndex: (ref: unknown) => Promise<number>;
      getPage: (n: number) => Promise<{
        getViewport: (o: {scale: number}) => {width: number; height: number};
        render: (o: {
          canvasContext: CanvasRenderingContext2D;
          viewport: {width: number; height: number};
        }) => {promise: Promise<void>; cancel: () => void};
        getTextContent: () => Promise<{items: Array<{str?: string}>}>;
      }>;
      destroy: () => Promise<void>;
    }>;
  };
}

declare module 'pdfjs-dist/build/pdf.worker.min.mjs?url' {
  const url: string;
  export default url;
}

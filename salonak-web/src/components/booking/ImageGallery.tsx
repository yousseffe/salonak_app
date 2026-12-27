import { useState } from "react";
import { ImageIcon } from "lucide-react";

interface Props {
  images: string[];
}

export const ImageGallery = ({ images }: Props) => {
  const [selected, setSelected] = useState(0);

  if (images.length === 0) {
    return (
      <div className="aspect-[4/3] rounded-xl bg-muted flex items-center justify-center">
        <ImageIcon className="h-16 w-16 text-muted-foreground/30" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="aspect-[4/3] rounded-xl overflow-hidden bg-muted">
        <img
          src={images[selected]}
          alt="Service"
          className="w-full h-full object-cover"
        />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((url, idx) => (
            <button
              key={idx}
              onClick={() => setSelected(idx)}
              className={`w-16 h-16 rounded-lg overflow-hidden border-2 flex-shrink-0 transition-colors ${
                idx === selected ? "border-primary" : "border-transparent hover:border-muted-foreground/30"
              }`}
            >
              <img src={url} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

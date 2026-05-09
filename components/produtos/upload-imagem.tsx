"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Upload, Loader2, X, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface UploadImagemProps {
  value: string;
  onChange: (url: string) => void;
  onFile?: (file: File | null) => void;
  uploadImediato?: boolean;
  className?: string;
}

const MAX_BYTES = 2 * 1024 * 1024;
const TIPOS_OK = ["image/jpeg", "image/png", "image/webp"];

export function UploadImagem({
  value,
  onChange,
  onFile,
  uploadImediato = true,
  className,
}: UploadImagemProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  // libera object URL ao desmontar/trocar
  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const handleFile = useCallback(
    async (file: File) => {
      if (!TIPOS_OK.includes(file.type)) {
        toast.error("Use JPEG, PNG ou WebP");
        return;
      }
      if (file.size > MAX_BYTES) {
        toast.error("Imagem maior que 2MB");
        return;
      }

      if (!uploadImediato) {
        // só preview local — upload é feito depois (no submit)
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        const url = URL.createObjectURL(file);
        setObjectUrl(url);
        onChange(url);
        onFile?.(file);
        return;
      }

      setEnviando(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const resp = await fetch("/api/upload/produto-imagem", {
          method: "POST",
          body: fd,
        });
        const data = await resp.json();
        if (!resp.ok) {
          toast.error(data.error ?? "Falha no upload");
          return;
        }
        onChange(data.url);
        toast.success("Imagem enviada");
      } catch {
        toast.error("Erro de rede");
      } finally {
        setEnviando(false);
      }
    },
    [onChange, onFile, uploadImediato, objectUrl],
  );

  const remover = () => {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      setObjectUrl(null);
    }
    onChange("");
    onFile?.(null);
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        className={cn(
          "relative flex flex-col items-center justify-center gap-2 h-36 rounded-lg border-2 border-dashed transition-colors cursor-pointer",
          arrastando
            ? "border-primary bg-primary/5"
            : "border-input hover:border-primary/50 hover:bg-muted/40",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt="Pré-visualização"
            className="max-h-full max-w-full object-contain rounded"
          />
        ) : (
          <>
            {enviando ? (
              <Loader2 className="w-7 h-7 animate-spin text-muted-foreground" />
            ) : (
              <Upload className="w-7 h-7 text-muted-foreground" />
            )}
            <p className="text-xs text-muted-foreground text-center px-3">
              Clique ou arraste uma imagem<br />
              <span className="text-[10px]">JPEG/PNG/WebP até 2MB</span>
            </p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = "";
          }}
        />
      </div>
      {value && (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => inputRef.current?.click()}
            disabled={enviando}
          >
            <ImageIcon className="w-3 h-3" /> Trocar
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={remover}
            disabled={enviando}
          >
            <X className="w-3 h-3" /> Remover
          </Button>
        </div>
      )}
    </div>
  );
}

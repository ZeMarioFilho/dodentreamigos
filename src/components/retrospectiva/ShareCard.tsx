import { useEffect, useState } from "react";
import { Link2, Share2 } from "lucide-react";
import { toast } from "sonner";
import streetBg from "@/assets/retrospectiva-rua.jpg";
import {
  Big,
  C,
  Gap,
  Photo,
  Text,
  Title,
  fit,
  u,
  type Story,
} from "@/components/retrospectiva/StoryKit";

export interface ShareData {
  year: number;
  kicker: string;
  title: string;
  subtitle: string;
  /** Seis números: [valor, rótulo]. */
  cells: [string, string][];
  fileName: string;
  /** Caminho do link próprio, sem o domínio. */
  path: string;
}

const W = 1080;
const H = 1920;

/** Desenha a imagem vertical (1080×1920) para WhatsApp e Instagram. */
async function drawCard(d: ShareData): Promise<Blob> {
  const img = new Image();
  img.src = streetBg;
  await Promise.all([
    img.decode(),
    document.fonts.load('80px "Bebas Neue"'),
    document.fonts.load('600 40px "Inter"'),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  const scale = H / img.height;
  g.drawImage(img, -(img.width * scale - W) * 0.88, 0, img.width * scale, H);
  const shade = g.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, "rgba(20,20,15,.55)");
  shade.addColorStop(0.25, "rgba(20,20,15,.1)");
  shade.addColorStop(0.6, "rgba(20,20,15,.95)");
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);

  const text = (
    t: string,
    x: number,
    y: number,
    font: (s: number) => string,
    size: number,
    color: string,
    max: number,
  ) => {
    let s = size;
    g.font = font(s);
    while (g.measureText(t).width > max && s > 20) g.font = font(--s);
    g.fillStyle = color;
    g.fillText(t, x, y);
  };
  const display = (s: number) => `${s}px "Bebas Neue", Impact, sans-serif`;
  const body = (s: number) => `600 ${s}px Inter, system-ui, sans-serif`;
  const x = 72;
  const inner = W - x * 2;
  text("DOD ENTRE AMIGOS", x, 130, display, 64, C.off, inner);
  text(d.kicker, x, 1020, body, 44, C.off, inner);
  text(d.title.toLocaleUpperCase("pt-BR"), x, 1210, display, 210, C.off, inner);
  text(d.subtitle, x, 1300, body, 46, C.sand, inner);
  const col = inner / 3;
  d.cells.forEach(([value, label], i) => {
    const cx = x + (i % 3) * col;
    const cy = 1475 + Math.floor(i / 3) * 210;
    text(value.toLocaleUpperCase("pt-BR"), cx, cy, display, 120, C.gold, col - 28);
    text(label, cx, cy + 54, body, 38, C.off, col - 28);
  });
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error("imagem vazia"))), "image/png"),
  );
}

function ShareActions({ data }: { data: ShareData }) {
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  // A imagem fica pronta antes do toque: o iPhone só abre o compartilhamento na hora do toque.
  const key = JSON.stringify(data);
  useEffect(() => {
    let live = true;
    setFile(null);
    setFailed(false);
    drawCard(JSON.parse(key) as ShareData)
      .then((b) => live && setFile(new File([b], `${data.fileName}.png`, { type: "image/png" })))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [key, data.fileName]);

  const url = () => `${window.location.origin}${data.path}`;
  const share = async () => {
    if (!file) return;
    if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ files: [file], title: `Retrospectiva DEA ${data.year}` });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    const href = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = href;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
    toast.success("Imagem salva neste aparelho");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      toast.success("Link copiado");
    } catch {
      toast.message(url());
    }
  };
  const btn = "relative z-20 flex items-center justify-center rounded-sm disabled:opacity-60";
  return (
    <div className="flex" style={{ gap: u(8) }}>
      <button
        type="button"
        onClick={share}
        disabled={!file}
        className={`${btn} font-display flex-1`}
        style={{
          minHeight: u(50),
          gap: u(8),
          background: C.off,
          color: C.coal,
          fontSize: u(21),
          letterSpacing: "0.04em",
        }}
      >
        <Share2 aria-hidden="true" style={{ width: u(18), height: u(18) }} />
        {failed ? "Imagem indisponível" : file ? "Compartilhar imagem" : "Preparando imagem"}
      </button>
      <button
        type="button"
        onClick={copy}
        aria-label="Copiar link"
        title="Copiar link"
        className={btn}
        style={{ width: u(50), minHeight: u(50), border: `1px solid ${C.off}` }}
      >
        <Link2 aria-hidden="true" style={{ width: u(20), height: u(20) }} />
      </button>
    </div>
  );
}

export function shareStory(data: ShareData): Story {
  return {
    key: "cartao",
    label: "Cartão para compartilhar",
    bg: C.coal,
    ink: C.off,
    under: (
      <Photo
        position="88% 50%"
        shade="linear-gradient(180deg, rgba(20,20,15,.55) 0%, rgba(20,20,15,.1) 25%, rgba(20,20,15,.95) 58%)"
      />
    ),
    body: (
      <>
        <Gap />
        <Text bold>{data.kicker}</Text>
        <Title size={fit(data.title, 72)}>{data.title}</Title>
        <Text size={17} bold color={C.sand}>
          {data.subtitle}
        </Text>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: `${u(12)} ${u(10)}`,
          }}
        >
          {data.cells.map(([value, label]) => (
            <div key={label} className="min-w-0">
              <Big
                size={fit(value, 42, 104)}
                color={C.gold}
                style={{ height: u(40), display: "flex", alignItems: "flex-end" }}
              >
                {value}
              </Big>
              <Text size={14} bold>
                {label}
              </Text>
            </div>
          ))}
        </div>
        <ShareActions data={data} />
      </>
    ),
  };
}

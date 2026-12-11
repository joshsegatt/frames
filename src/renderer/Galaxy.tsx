import { useEffect, useRef } from 'react'

// Galáxia espiral em 3D, desenhada em canvas: fundo das telas de espera.
// Cada estrela tem posição no espaço; a cada quadro a galáxia gira e a câmera projeta em perspectiva.

type Star = { x: number; y: number; z: number; size: number; r: number; g: number; b: number; a: number }

const ARMS = 3
const DISK = 5200 // estrelas no disco
const FIELD = 900 // estrelas distantes, ao redor

// Pseudoaleatório com semente: a galáxia é a mesma toda vez.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

function makeStars(): Star[] {
  const rand = rng(7)
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5
  const stars: Star[] = []
  for (let i = 0; i < DISK; i++) {
    const t = Math.pow(rand(), 2.3) // mais estrelas perto do centro: núcleo cheio, braços se abrindo
    const radius = 14 + t * 560
    const arm = (i % ARMS) * ((Math.PI * 2) / ARMS)
    const angle = arm + radius * 0.012 + gauss() * (0.35 + t * 0.25)
    const thick = (1 - t) * 26 + 6
    // Núcleo quente (laranja e branco) esfriando para branco neutro nas bordas.
    const warm = Math.max(0, 1 - t * 1.6)
    stars.push({
      x: Math.cos(angle) * radius + gauss() * 14,
      y: gauss() * thick,
      z: Math.sin(angle) * radius + gauss() * 14,
      size: 0.5 + rand() * (1.3 - t * 0.6),
      r: 255,
      g: Math.round(255 - warm * 120),
      b: Math.round(255 - warm * 215),
      a: Math.min(1, 0.35 + rand() * 0.5 + warm * 0.25),
    })
  }
  for (let i = 0; i < FIELD; i++) {
    // Casca esférica distante: dá profundidade quando a câmera gira.
    const u = rand() * 2 - 1
    const phi = rand() * Math.PI * 2
    const d = 900 + rand() * 1400
    const s = Math.sqrt(1 - u * u)
    stars.push({ x: Math.cos(phi) * s * d, y: u * d, z: Math.sin(phi) * s * d, size: 0.4 + rand() * 0.8, r: 235, g: 235, b: 240, a: 0.25 + rand() * 0.4 })
  }
  return stars
}

export function Galaxy({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const stars = makeStars()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0
    let h = 0
    let frame = 0
    let start = performance.now()

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.max(1, Math.round(w * dpr))
      canvas.height = Math.max(1, Math.round(h * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = (now: number) => {
      const time = (now - start) / 1000
      const spin = time * 0.035 // a galáxia gira devagar
      const tilt = 1.08 + Math.sin(time * 0.07) * 0.08 // câmera balança de leve
      const cs = Math.cos(spin)
      const sn = Math.sin(spin)
      const ct = Math.cos(tilt)
      const st = Math.sin(tilt)
      const focal = Math.min(w, h) * 1.05
      const camera = 1150
      const cx = w / 2
      const cy = h / 2

      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, w, h)

      // Brilho do núcleo, atrás das estrelas.
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(w, h) * 0.32)
      core.addColorStop(0, 'rgba(255, 170, 100, 0.45)')
      core.addColorStop(0.3, 'rgba(255, 106, 26, 0.14)')
      core.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = core
      ctx.fillRect(0, 0, w, h)

      ctx.globalCompositeOperation = 'lighter'
      for (const s of stars) {
        // Gira no plano do disco e inclina para a câmera.
        const x = s.x * cs - s.z * sn
        const z0 = s.x * sn + s.z * cs
        const y = s.y * ct - z0 * st
        const z = s.y * st + z0 * ct + camera
        if (z < 60) continue
        const k = focal / z
        const px = cx + x * k
        const py = cy + y * k
        if (px < -4 || py < -4 || px > w + 4 || py > h + 4) continue
        const depth = Math.min(1, 900 / z)
        const size = s.size * k * 1.4
        ctx.fillStyle = `rgba(${s.r}, ${s.g}, ${s.b}, ${s.a * depth})`
        if (size < 1.2) ctx.fillRect(px, py, Math.max(0.6, size), Math.max(0.6, size))
        else {
          ctx.beginPath()
          ctx.arc(px, py, size / 2, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      if (!still && !document.hidden) frame = requestAnimationFrame(draw)
    }

    const onVisible = () => {
      if (!document.hidden && !still) {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(draw)
      }
    }

    resize()
    const ro = new ResizeObserver(() => {
      resize()
      if (still) draw(start)
    })
    ro.observe(canvas)
    document.addEventListener('visibilitychange', onVisible)
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVisible)
      start = 0
    }
  }, [])

  return <canvas ref={ref} className={`galaxy ${className ?? ''}`} aria-hidden="true" />
}

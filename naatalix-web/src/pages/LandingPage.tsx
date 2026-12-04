import { useEffect, useRef, useState, useCallback, Suspense } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Users, FileText, Package, ChartLine, ShieldCheck,
  CheckCircle, ArrowRight, Truck, Star, ArrowUpRight,
} from '@phosphor-icons/react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF, Environment, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { useAuthStore } from '@/store/authStore'

// ─── 3D Laptop (Three.js / GLB) ───────────────────────────────────────────────

/** Draw a mini Naatalix dashboard onto a canvas — light theme matching the real app */
function buildDashboardCanvas(): HTMLCanvasElement {
  const W = 1280, H = 800
  const cv = document.createElement('canvas')
  cv.width = W; cv.height = H
  const c = cv.getContext('2d')!

  function rr(x: number, y: number, w: number, h: number, r: number) {
    c.beginPath()
    c.moveTo(x + r, y)
    c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r)
    c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r)
    c.lineTo(x + r, y + h); c.arcTo(x, y + h, x, y + h - r, r)
    c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r)
    c.closePath()
  }

  const SB = 192  // sidebar width
  const HDR = 52  // header height

  // Page background
  c.fillStyle = '#f1f5f9'; c.fillRect(0, 0, W, H)

  // ── Sidebar ──
  c.fillStyle = '#0f172a'; c.fillRect(0, 0, SB, H)

  // Logo
  c.fillStyle = '#5b5ea6'; rr(14, 14, 32, 32, 7); c.fill()
  c.fillStyle = '#fff'; c.font = 'bold 15px system-ui'; c.textAlign = 'center'
  c.fillText('N', 30, 35); c.textAlign = 'left'
  c.fillStyle = '#c7d2fe'; c.font = 'bold 12px system-ui'; c.fillText('Naatalix', 54, 35)

  // Plan badge
  c.fillStyle = 'rgba(91,94,166,0.25)'; rr(12, 54, 168, 20, 5); c.fill()
  c.fillStyle = '#a5b4fc'; c.font = '9px system-ui'; c.fillText('Plan Essentiel · 14j restants', 18, 67)

  // Nav items
  ;[
    { label: 'Tableau de bord', active: true },
    { label: 'CRM & Clients', active: false },
    { label: 'Commercial', active: false },
    { label: 'Stock', active: false },
    { label: 'Finances', active: false },
  ].forEach(({ label, active }, i) => {
    const y = 86 + i * 34
    if (active) {
      c.fillStyle = 'rgba(91,94,166,0.3)'; rr(8, y, 176, 26, 6); c.fill()
      c.fillStyle = '#c7d2fe'
    } else {
      c.fillStyle = 'rgba(255,255,255,0.28)'
    }
    c.font = `${active ? 'bold' : 'normal'} 10px system-ui`
    c.fillText(label, 20, y + 17)
  })

  // ── Header ──
  c.fillStyle = '#fff'; c.fillRect(SB, 0, W - SB, HDR)
  c.strokeStyle = '#e2e8f0'; c.lineWidth = 1
  c.beginPath(); c.moveTo(SB, HDR); c.lineTo(W, HDR); c.stroke()
  c.fillStyle = '#1e293b'; c.font = 'bold 14px system-ui'
  c.fillText('Tableau de bord', SB + 20, 22)
  c.fillStyle = '#94a3b8'; c.font = '10px system-ui'
  c.fillText('Décembre 2026', SB + 20, 38)

  // User avatar (top right)
  c.fillStyle = '#5b5ea6'; c.beginPath(); c.arc(W - 24, 26, 14, 0, Math.PI * 2); c.fill()
  c.fillStyle = '#fff'; c.font = 'bold 11px system-ui'; c.textAlign = 'center'
  c.fillText('AB', W - 24, 30); c.textAlign = 'left'

  // ── Stat cards (4) ──
  const cards = [
    { l: "Chiffre d'affaires", v: '4 850 000', u: 'FCFA', d: '+12%', bg: '#ede9fe', ic: '#7c3aed' },
    { l: 'Clients actifs',     v: '247',        u: '',     d: '+8 ce mois', bg: '#dcfce7', ic: '#16a34a' },
    { l: 'Factures en attente',v: '12',          u: '',     d: '3 urgentes', bg: '#fef9c3', ic: '#d97706' },
    { l: 'Score de santé',     v: '8.4',         u: '/ 10', d: 'Excellent', bg: '#dbeafe', ic: '#2563eb' },
  ]
  const cx = SB + 16, cy = HDR + 14, cw = 234, ch = 72, cg = 12
  cards.forEach((s, i) => {
    const x = cx + i * (cw + cg)
    c.fillStyle = '#fff'; rr(x, cy, cw, ch, 10); c.fill()
    c.strokeStyle = '#e9edf5'; c.lineWidth = 1; rr(x, cy, cw, ch, 10); c.stroke()
    // Icon box
    c.fillStyle = s.bg; rr(x + 10, cy + 12, 30, 30, 7); c.fill()
    c.fillStyle = s.ic; c.font = 'bold 13px system-ui'; c.textAlign = 'center'
    c.fillText('●', x + 25, cy + 32); c.textAlign = 'left'
    // Value
    c.fillStyle = '#1e293b'; c.font = `bold ${s.u ? '13' : '18'}px system-ui`
    c.fillText(s.v + (s.u ? ' ' + s.u : ''), x + 48, cy + 30)
    // Label
    c.fillStyle = '#94a3b8'; c.font = '8px system-ui'; c.fillText(s.l, x + 48, cy + 44)
    // Delta
    c.fillStyle = s.ic; c.font = 'bold 8px system-ui'; c.fillText(s.d, x + 48, cy + 57)
  })

  // ── Chart card ──
  const chartX = SB + 16, chartY = HDR + 14 + ch + 14, chartW = 568, chartH = 200
  c.fillStyle = '#fff'; rr(chartX, chartY, chartW, chartH, 10); c.fill()
  c.strokeStyle = '#e9edf5'; c.lineWidth = 1; rr(chartX, chartY, chartW, chartH, 10); c.stroke()
  c.fillStyle = '#1e293b'; c.font = 'bold 10px system-ui'
  c.fillText("Évolution du CA — 6 derniers mois", chartX + 14, chartY + 18)
  c.fillStyle = '#94a3b8'; c.font = '8px system-ui'; c.fillText('en FCFA', chartX + 14, chartY + 30)

  // Grid lines
  c.strokeStyle = '#f1f5f9'; c.lineWidth = 1
  ;[0.25, 0.5, 0.75, 1].forEach((f) => {
    const gy = chartY + chartH - 24 - f * (chartH - 48)
    c.beginPath(); c.moveTo(chartX + 10, gy); c.lineTo(chartX + chartW - 10, gy); c.stroke()
  })

  // Bars
  ;[42, 55, 48, 68, 72, 100].forEach((h, i) => {
    const bw = 52, gap = 30
    const bx = chartX + 20 + i * (bw + gap)
    const bh = (h / 100) * (chartH - 54)
    const by = chartY + chartH - 24 - bh
    const isLast = i === 5
    const grad = c.createLinearGradient(bx, by, bx, by + bh)
    grad.addColorStop(0, isLast ? '#7c3aed' : '#a5b4fc')
    grad.addColorStop(1, isLast ? '#a78bfa' : '#ddd6fe')
    c.fillStyle = grad
    c.beginPath()
    c.moveTo(bx + 4, by); c.lineTo(bx + bw - 4, by)
    c.arcTo(bx + bw, by, bx + bw, by + 4, 4)
    c.lineTo(bx + bw, by + bh); c.lineTo(bx, by + bh); c.lineTo(bx, by + 4)
    c.arcTo(bx, by, bx + 4, by, 4); c.closePath(); c.fill()
    c.fillStyle = '#94a3b8'; c.font = '8px system-ui'; c.textAlign = 'center'
    c.fillText(['Juil','Août','Sep','Oct','Nov','Déc'][i], bx + bw / 2, chartY + chartH - 7)
    c.textAlign = 'left'
  })

  // ── Right panel — recent activity ──
  const rx = SB + 16 + chartW + 14, ry = HDR + 14 + ch + 14
  const rw = W - rx - 16, rh = chartH
  c.fillStyle = '#fff'; rr(rx, ry, rw, rh, 10); c.fill()
  c.strokeStyle = '#e9edf5'; c.lineWidth = 1; rr(rx, ry, rw, rh, 10); c.stroke()
  c.fillStyle = '#1e293b'; c.font = 'bold 10px system-ui'; c.fillText('Dernières activités', rx + 14, ry + 18)

  ;[
    { t: 'Facture #1042 · Alpha SA',  s: '245 000 F · 2h',  col: '#7c3aed' },
    { t: 'Devis #0923 · Beta Corp',   s: '180 000 F · 5h',  col: '#16a34a' },
    { t: 'Alerte stock · Produit X',  s: 'Critique · 6h',   col: '#d97706' },
    { t: 'Paiement · Gamma SARL',     s: '95 000 F · hier', col: '#2563eb' },
    { t: 'Client · Delta Industries', s: 'Ajouté · hier',   col: '#7c3aed' },
  ].forEach((a, i) => {
    const ay = ry + 32 + i * 32
    c.fillStyle = a.col; c.beginPath(); c.arc(rx + 16, ay + 7, 4, 0, Math.PI * 2); c.fill()
    if (i < 4) {
      c.strokeStyle = '#f1f5f9'; c.lineWidth = 1
      c.beginPath(); c.moveTo(rx + 16, ay + 11); c.lineTo(rx + 16, ay + 32); c.stroke()
    }
    c.fillStyle = '#1e293b'; c.font = '9px system-ui'; c.fillText(a.t, rx + 28, ay + 10)
    c.fillStyle = '#94a3b8'; c.font = '8px system-ui'; c.fillText(a.s, rx + 28, ay + 22)
  })

  // ── Bottom row — 2 small cards ──
  const br = HDR + 14 + ch + 14 + chartH + 14
  ;[
    { l: 'Commandes en cours', v: '7', bg: '#fff', col: '#1e293b', accent: '#7c3aed' },
    { l: 'Délai moyen paiement', v: '18 jours', bg: '#fff', col: '#1e293b', accent: '#d97706' },
  ].forEach((s, i) => {
    const bx = SB + 16 + i * (cw + cg), bw2 = cw, bh2 = H - br - 14
    if (bh2 < 20) return
    c.fillStyle = s.bg; rr(bx, br, bw2, bh2, 10); c.fill()
    c.strokeStyle = '#e9edf5'; c.lineWidth = 1; rr(bx, br, bw2, bh2, 10); c.stroke()
    c.fillStyle = '#94a3b8'; c.font = '8px system-ui'; c.fillText(s.l, bx + 12, br + 16)
    c.fillStyle = s.col; c.font = 'bold 16px system-ui'; c.fillText(s.v, bx + 12, br + 36)
    c.fillStyle = s.accent; c.font = 'bold 8px system-ui'; c.fillText('→ voir détail', bx + 12, br + 50)
  })

  return cv
}

const _corners = [
  new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(),
  new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(),
]

/** LaptopModel — ouvre le lid et projette sa bounding box sur le canvas HTML */
function LaptopModel({
  progress,
  overlayRef,
}: {
  progress: number
  overlayRef: React.RefObject<HTMLDivElement | null>
}) {
  const { scene } = useGLTF('/laptop.glb')
  const { size } = useThree()
  const groupRef      = useRef<THREE.Group>(null)
  const lidRef        = useRef<THREE.Object3D | null>(null)
  const lidInitX      = useRef<number | null>(null)
  const ready         = useRef(false)

  useEffect(() => {
    if (!groupRef.current || ready.current) return
    ready.current = true

    const box = new THREE.Box3().setFromObject(groupRef.current)
    const sz  = box.getSize(new THREE.Vector3())
    const max = Math.max(sz.x, sz.y, sz.z)
    if (max > 0) groupRef.current.scale.setScalar(3.4 / max)

    const box2   = new THREE.Box3().setFromObject(groupRef.current)
    const center = box2.getCenter(new THREE.Vector3())
    groupRef.current.position.set(-center.x, -center.y + 0.15, -center.z)

    scene.traverse((child) => {
      if (lidRef.current) return
      const n = child.name.toLowerCase()
      if (n.includes('lid') || n.includes('screen') || n.includes('upper') ||
          n.includes('top') || n.includes('display') || n.includes('cover')) {
        lidRef.current = child
      }
    })
    if (!lidRef.current && scene.children.length >= 2) lidRef.current = scene.children[1]
  }, [scene])

  useFrame(({ camera }) => {
    if (!lidRef.current) return
    if (lidInitX.current === null) {
      lidInitX.current = lidRef.current.rotation.x
      // Snap immédiatement à la position fermée — évite le flash "ouvert" au chargement
      lidRef.current.rotation.x = lidInitX.current + Math.PI / 2 - 0.08
      return
    }

    // Animate lid
    const init   = lidInitX.current
    const closed = init + Math.PI / 2 - 0.08
    const open   = init - 0.15
    const target = THREE.MathUtils.lerp(closed, open, progress)
    lidRef.current.rotation.x = THREE.MathUtils.lerp(lidRef.current.rotation.x, target, 0.09)

    // Project lid bounding box → CSS pixels on the canvas element
    if (!overlayRef.current) return
    lidRef.current.updateWorldMatrix(true, true)
    const bb = new THREE.Box3().setFromObject(lidRef.current)

    // All 8 corners
    const { min: mn, max: mx } = bb
    _corners[0].set(mn.x, mn.y, mn.z); _corners[1].set(mx.x, mn.y, mn.z)
    _corners[2].set(mn.x, mx.y, mn.z); _corners[3].set(mx.x, mx.y, mn.z)
    _corners[4].set(mn.x, mn.y, mx.z); _corners[5].set(mx.x, mn.y, mx.z)
    _corners[6].set(mn.x, mx.y, mx.z); _corners[7].set(mx.x, mx.y, mx.z)

    let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity
    _corners.forEach((c) => {
      const p = c.clone().project(camera)
      const px = ( p.x + 1) / 2 * size.width
      const py = (-p.y + 1) / 2 * size.height
      if (px < x1) x1 = px; if (px > x2) x2 = px
      if (py < y1) y1 = py; if (py > y2) y2 = py
    })

    const bw = x2 - x1
    const bh = y2 - y1

    // ── BEZEL TUNING — ajuste ces 4 valeurs (0.0–0.5) pour caler l'overlay sur l'écran ──
    const BEZEL_LEFT   = 0.03   // 10% inset gauche
    const BEZEL_RIGHT  = 0.04   // 10% inset droit
    const BEZEL_TOP    = 0.08   // 12% inset haut (biseau webcam)
    const BEZEL_BOTTOM = 0.08   // 8% inset bas
    // ─────────────────────────────────────────────────────────────────────────────────────

    const div = overlayRef.current
    div.style.left   = `${x1 + bw * BEZEL_LEFT}px`
    div.style.top    = `${y1 + bh * BEZEL_TOP}px`
    div.style.width  = `${bw * (1 - BEZEL_LEFT - BEZEL_RIGHT)}px`
    div.style.height = `${bh * (1 - BEZEL_TOP - BEZEL_BOTTOM)}px`

    // Fade-in seulement quand scroll quasi terminé (progress >= 0.97)
    const op = Math.max(0, Math.min(1, (progress - 0.97) / 0.03))
    div.style.opacity = String(op)
  })

  return (
    <group ref={groupRef} rotation={[0.08, 0, 0]}>
      <primitive object={scene} />
    </group>
  )
}

function Laptop3D({ progress }: { progress: number }) {
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const [imgSrc, setImgSrc] = useState('')

  useEffect(() => {
    setImgSrc(buildDashboardCanvas().toDataURL('image/webp', 0.9))
  }, [])

  return (
    <div style={{
      position: 'relative',
      width: 'clamp(360px, 60vw, 660px)',
      height: 'clamp(280px, 46vw, 500px)',
      flexShrink: 0,
    }}>
      <Suspense fallback={
        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '50%', border: '3px solid var(--color-border)', borderTopColor: 'var(--color-primary)', animation: 'spin 0.8s linear infinite' }} />
        </div>
      }>
        <Canvas
          camera={{ position: [0, 0.6, 5.2], fov: 40 }}
          style={{ background: 'transparent', width: '100%', height: '100%' }}
          gl={{ alpha: true, antialias: true }}
        >
          <ambientLight intensity={0.85} />
          <directionalLight position={[5, 10, 7]} intensity={1.5} castShadow />
          <directionalLight position={[-3, 4, -3]} intensity={0.4} color="#8b87d4" />
          <Environment preset="city" />
          <LaptopModel progress={progress} overlayRef={overlayRef} />
          <ContactShadows position={[0, -1.6, 0]} opacity={0.4} scale={6} blur={2} far={3} />
        </Canvas>
      </Suspense>

      {/* Overlay positionné par Three.js via overlayRef + direct DOM updates */}
      <div ref={overlayRef} style={{
        position: 'absolute',
        opacity: 0,
        pointerEvents: 'none',
        zIndex: 2,
        overflow: 'hidden',
        borderRadius: '3px',
        background: '#f1f5f9',
        // ── TILT TUNING — rotateX: positif = bas vers toi / haut recule ; négatif = inverse ──
        transform: 'perspective(800px) rotateX(-4deg)',
        transformOrigin: 'center center',
      }}>
        {imgSrc && (
          <img src={imgSrc} style={{ width: '100%', height: '100%', display: 'block', objectFit: 'fill' }} alt="" />
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

// Preload the GLB so it's ready when the section appears
useGLTF.preload('/laptop.glb')

// ─── Data ─────────────────────────────────────────────────────────────────────

const FEATURES = [
  { icon: <Users size={22} weight="duotone" />, color: '#4570ba', bg: '#dae2f1', title: 'CRM & Clients', desc: 'Gérez vos clients, prospects et pipeline commercial en un seul endroit.' },
  { icon: <FileText size={22} weight="duotone" />, color: '#5f5ba4', bg: '#dfdeed', title: 'Devis & Factures', desc: 'Créez des documents professionnels en quelques secondes et suivez les paiements.' },
  { icon: <Package size={22} weight="duotone" />, color: '#716e91', bg: '#e3e2e9', title: 'Gestion des stocks', desc: "Suivez vos entrées, sorties et niveaux d'alerte en temps réel." },
  { icon: <ChartLine size={22} weight="duotone" />, color: '#5b5874', bg: '#c6c5d3', title: 'Santé financière', desc: 'Analysez votre rentabilité, marges et trésorerie avec des indicateurs clairs.' },
  { icon: <Truck size={22} weight="duotone" />, color: '#494a50', bg: '#e4e5e7', title: 'Fournisseurs & Achats', desc: 'Centralisez vos bons de commande et relations fournisseurs.' },
  { icon: <ShieldCheck size={22} weight="duotone" />, color: '#4c4884', bg: '#efeff6', title: 'Rôles & Accès', desc: 'Admin, Manager, Commercial, Finance, Stock — chaque collaborateur à sa place.' },
]

const PLANS = [
  { name: 'Essentiel', price: '15 000', desc: 'Pour les petites structures.', features: ['3 utilisateurs', 'CRM basique', 'Devis & factures', 'Stock & catalogue'], highlight: false, cta: 'Commencer' },
  { name: 'Pro', price: '35 000', desc: 'Pour les PME en croissance.', features: ['10 utilisateurs', 'Pipeline CRM', 'Avoirs & relances', 'Alertes de stock', 'Analyse financière', 'Simulations'], highlight: true, cta: 'Essai gratuit 14j' },
  { name: 'Business', price: '75 000', desc: 'Pour les grandes structures.', features: ['Utilisateurs illimités', 'Multi-sites', 'API access', 'Toutes fonctionnalités Pro', 'Support prioritaire'], highlight: false, cta: 'Contacter' },
]

const STATS = [
  { value: '14 j', label: 'Essai gratuit offert' },
  { value: '5 min', label: 'Pour créer une facture' },
  { value: '5', label: 'Modules intégrés' },
  { value: '24/7', label: 'Données sécurisées' },
]

// ─── Main page ────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const navigate = useNavigate()
  const token = useAuthStore((s) => s.token)
  const [mouse, setMouse] = useState({ x: 50, y: 50 })
  const laptopSectionRef = useRef<HTMLDivElement>(null)
  const [laptopProgress, setLaptopProgress] = useState(0)

  useEffect(() => {
    if (token) navigate('/dashboard', { replace: true })
  }, [token, navigate])

  // Cursor gradient tracking
  useEffect(() => {
    const handler = (e: MouseEvent) =>
      setMouse({ x: (e.clientX / window.innerWidth) * 100, y: (e.clientY / window.innerHeight) * 100 })
    window.addEventListener('mousemove', handler, { passive: true })
    return () => window.removeEventListener('mousemove', handler)
  }, [])

  // Laptop scroll-open progress
  useEffect(() => {
    const handler = () => {
      const el = laptopSectionRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const scrollable = el.offsetHeight - window.innerHeight
      const scrolled = Math.max(0, -rect.top)
      setLaptopProgress(Math.min(1, scrolled / scrollable))
    }
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  // Scroll-in animations via IntersectionObserver
  const animRefs = useRef<(HTMLElement | null)[]>([])
  const setAnimRef = useCallback((i: number) => (el: HTMLElement | null) => {
    animRefs.current[i] = el
  }, [])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const el = entry.target as HTMLElement
            el.style.opacity = '1'
            el.style.transform = 'translateY(0) scale(1)'
            observer.unobserve(el)
          }
        }),
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    )

    animRefs.current.filter(Boolean).forEach((el, i) => {
      const e = el as HTMLElement
      e.style.opacity = '0'
      e.style.transform = 'translateY(28px) scale(0.98)'
      e.style.transition = `opacity 0.65s cubic-bezier(.22,1,.36,1) ${i * 0.07}s, transform 0.65s cubic-bezier(.22,1,.36,1) ${i * 0.07}s`
      observer.observe(e)
    })
    return () => observer.disconnect()
  }, [])

  return (
    <div style={{ background: 'var(--color-background)', color: 'var(--color-text)', fontFamily: 'var(--font-sans)' }}>

      {/* ── Hero ── */}
      <section style={{ position: 'relative', overflow: 'hidden', background: 'var(--color-sidebar-bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        {/* Cursor glow */}
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0, overflow: 'hidden' }}>
          <div style={{
            position: 'absolute',
            width: '750px', height: '750px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, color-mix(in srgb, var(--color-primary) 18%, transparent) 0%, transparent 60%)',
            left: `${mouse.x}%`,
            top: `${mouse.y}%`,
            transform: 'translate(-50%, -50%)',
            transition: 'left 0.45s ease, top 0.45s ease',
          }} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(145deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.0) 60%)' }} />
        </div>

        {/* Navbar */}
        <nav style={{ position: 'relative', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 clamp(20px, 5vw, 48px)', height: '64px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="16" height="16" viewBox="0 0 32 32" fill="none">
                <path d="M7 24V8L16 17L25 8V24" stroke="white" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span style={{ color: '#fff', fontWeight: 700, fontSize: '17px', letterSpacing: '-0.3px' }}>Naatalix</span>
          </div>

          <div style={{ display: 'flex', gap: '28px', fontSize: '14px', fontWeight: 500 }}>
            {['Fonctionnalités', 'Tarifs', 'À propos'].map((l, i) => (
              <a key={i} href={['#fonctionnalites', '#tarifs', '#a-propos'][i]}
                style={{ color: 'rgba(255,255,255,0.55)', textDecoration: 'none', transition: 'color 0.2s' }}
                onMouseEnter={(e) => ((e.target as HTMLElement).style.color = '#fff')}
                onMouseLeave={(e) => ((e.target as HTMLElement).style.color = 'rgba(255,255,255,0.55)')}>
                {l}
              </a>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <Link to="/login" style={{ fontSize: '14px', fontWeight: 500, color: 'rgba(255,255,255,0.7)', textDecoration: 'none', padding: '8px 14px', borderRadius: '8px', transition: 'color 0.2s' }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = '#fff')}
              onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.7)')}>
              Connexion
            </Link>
            <Link to="/register" style={{ fontSize: '14px', fontWeight: 600, color: '#fff', textDecoration: 'none', padding: '9px 18px', borderRadius: '10px', background: 'var(--color-primary)', transition: 'opacity 0.2s, transform 0.2s' }}
              onMouseEnter={(e) => { const el = e.currentTarget as HTMLElement; el.style.opacity = '0.88'; el.style.transform = 'translateY(-1px)' }}
              onMouseLeave={(e) => { const el = e.currentTarget as HTMLElement; el.style.opacity = '1'; el.style.transform = 'none' }}>
              Essai gratuit
            </Link>
          </div>
        </nav>

        {/* Hero text */}
        <div style={{ position: 'relative', zIndex: 10, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '60px clamp(20px, 5vw, 48px) 70px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '7px 14px', borderRadius: '100px', background: 'color-mix(in srgb, var(--color-primary) 15%, transparent)', border: '1px solid color-mix(in srgb, var(--color-primary) 28%, transparent)', color: 'var(--color-primary)', fontSize: '13px', fontWeight: 600, marginBottom: '28px' }}>
            <Star size={13} weight="fill" />
            Essai gratuit 14 jours — aucune carte requise
          </div>

          <h1 style={{ fontSize: 'clamp(32px, 5.5vw, 64px)', fontWeight: 800, color: '#fff', lineHeight: 1.1, marginBottom: '20px', letterSpacing: '-1px', maxWidth: '800px' }}>
            Gérez votre entreprise<br />
            <span style={{ color: 'var(--color-primary)' }}>comme un pro</span>
          </h1>

          <p style={{ fontSize: 'clamp(15px, 1.8vw, 20px)', color: 'rgba(255,255,255,0.6)', maxWidth: '560px', lineHeight: 1.65, marginBottom: '36px' }}>
            Naatalix centralise votre CRM, facturation, stock et analyse financière en une seule plateforme pensée pour les PME africaines.
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link to="/register" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '14px 26px', borderRadius: '12px', background: 'var(--color-primary)', color: '#fff', fontWeight: 600, fontSize: '15px', textDecoration: 'none', boxShadow: '0 8px 32px color-mix(in srgb, var(--color-primary) 40%, transparent)', transition: 'transform 0.2s, box-shadow 0.2s' }}
              onMouseEnter={(e) => { const el = e.currentTarget as HTMLElement; el.style.transform = 'translateY(-2px)'; el.style.boxShadow = '0 12px 40px color-mix(in srgb, var(--color-primary) 50%, transparent)' }}
              onMouseLeave={(e) => { const el = e.currentTarget as HTMLElement; el.style.transform = 'none'; el.style.boxShadow = '0 8px 32px color-mix(in srgb, var(--color-primary) 40%, transparent)' }}>
              Démarrer gratuitement
              <ArrowRight size={18} weight="bold" />
            </Link>
            <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '14px 26px', borderRadius: '12px', background: 'rgba(255,255,255,0.08)', color: '#fff', fontWeight: 600, fontSize: '15px', textDecoration: 'none', border: '1px solid rgba(255,255,255,0.12)', transition: 'background 0.2s' }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.13)')}
              onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.08)')}>
              Se connecter
            </Link>
          </div>

          {/* Scroll hint */}
          <div style={{ marginTop: '48px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', color: 'rgba(255,255,255,0.3)', fontSize: '12px' }}>
            <span>Faites défiler pour découvrir</span>
            <div style={{ width: '20px', height: '32px', border: '1.5px solid rgba(255,255,255,0.15)', borderRadius: '10px', display: 'flex', justifyContent: 'center', paddingTop: '5px' }}>
              <div style={{ width: '3px', height: '7px', borderRadius: '2px', background: 'rgba(255,255,255,0.4)', animation: 'scrollHint 1.5s ease-in-out infinite' }} />
            </div>
          </div>
        </div>
      </section>

      {/* ── 3D Laptop sticky scroll section ── */}
      <div ref={laptopSectionRef} style={{ height: '220vh', background: 'var(--color-background)' }}>
        <div style={{ position: 'sticky', top: 0, height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '20px', overflow: 'hidden' }}>
          {/* Ambient glow */}
          <div style={{ position: 'absolute', width: '550px', height: '320px', borderRadius: '50%', background: 'radial-gradient(ellipse, color-mix(in srgb, var(--color-primary) 10%, transparent) 0%, transparent 70%)', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none', opacity: laptopProgress }} />

          <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--color-primary)', opacity: Math.min(1, laptopProgress * 4), margin: 0, zIndex: 1 }}>
            Découvrez l'interface
          </p>

          <Laptop3D progress={laptopProgress} />

          {/* Scroll cue fades out */}
          <div style={{ opacity: Math.max(0, 1 - laptopProgress * 8), position: 'absolute', bottom: '48px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', color: 'var(--color-text-muted)', fontSize: '13px', pointerEvents: 'none' }}>
            <span>Scroll pour ouvrir le laptop</span>
          </div>
        </div>
      </div>

      {/* ── Stats ── */}
      <section style={{ padding: '64px clamp(20px, 5vw, 48px)', background: 'var(--color-sidebar-bg)' }}>
        <div ref={setAnimRef(0) as (el: HTMLDivElement | null) => void}
          style={{ maxWidth: '800px', margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '32px', textAlign: 'center' }}>
          {STATS.map((s, i) => (
            <div key={i}>
              <p style={{ fontSize: 'clamp(26px, 3.5vw, 36px)', fontWeight: 800, color: '#fff', marginBottom: '4px' }}>{s.value}</p>
              <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.4)' }}>{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ── */}
      <section id="fonctionnalites" style={{ padding: 'clamp(48px, 8vw, 96px) clamp(20px, 5vw, 48px)' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <div ref={setAnimRef(1) as (el: HTMLDivElement | null) => void}
            style={{ textAlign: 'center', marginBottom: '56px' }}>
            <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--color-primary)', marginBottom: '12px' }}>Fonctionnalités</p>
            <h2 style={{ fontSize: 'clamp(26px, 4vw, 42px)', fontWeight: 800, color: 'var(--color-text)', marginBottom: '14px', letterSpacing: '-0.5px' }}>Tout ce dont votre PME a besoin</h2>
            <p style={{ fontSize: '16px', color: 'var(--color-text-secondary)', maxWidth: '480px', margin: '0 auto', lineHeight: 1.6 }}>Une plateforme complète qui remplace plusieurs outils et centralise vos opérations quotidiennes.</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '18px' }}>
            {FEATURES.map((f, i) => (
              <div key={i}
                ref={setAnimRef(2 + i) as (el: HTMLDivElement | null) => void}
                style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '16px', padding: '24px', cursor: 'default', transition: 'border-color 0.2s, transform 0.25s, box-shadow 0.25s' }}
                onMouseEnter={(e) => { const el = e.currentTarget as HTMLElement; el.style.borderColor = 'var(--color-primary)'; el.style.transform = 'translateY(-3px)'; el.style.boxShadow = '0 10px 32px color-mix(in srgb, var(--color-primary) 10%, transparent)' }}
                onMouseLeave={(e) => { const el = e.currentTarget as HTMLElement; el.style.borderColor = 'var(--color-border)'; el.style.transform = 'none'; el.style.boxShadow = 'none' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: f.bg, color: f.color, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '16px' }}>
                  {f.icon}
                </div>
                <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '8px' }}>{f.title}</h3>
                <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: 0 }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section id="tarifs" style={{ padding: 'clamp(48px, 8vw, 96px) clamp(20px, 5vw, 48px)', background: 'var(--color-surface-low)' }}>
        <div style={{ maxWidth: '1050px', margin: '0 auto' }}>
          <div ref={setAnimRef(8) as (el: HTMLDivElement | null) => void}
            style={{ textAlign: 'center', marginBottom: '56px' }}>
            <p style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--color-primary)', marginBottom: '12px' }}>Tarifs</p>
            <h2 style={{ fontSize: 'clamp(26px, 4vw, 42px)', fontWeight: 800, color: 'var(--color-text)', marginBottom: '14px', letterSpacing: '-0.5px' }}>Simple et transparent</h2>
            <p style={{ fontSize: '16px', color: 'var(--color-text-secondary)' }}>Choisissez le plan qui correspond à votre croissance. Payez en FCFA.</p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', alignItems: 'start' }}>
            {PLANS.map((p, i) => (
              <div key={i}
                ref={setAnimRef(9 + i) as (el: HTMLDivElement | null) => void}
                style={{ background: p.highlight ? 'var(--color-sidebar-bg)' : 'var(--color-surface)', border: p.highlight ? '2px solid var(--color-primary)' : '1px solid var(--color-border)', borderRadius: '20px', padding: '28px', display: 'flex', flexDirection: 'column', position: 'relative', transform: p.highlight ? 'scale(1.03)' : 'none' }}>
                {p.highlight && (
                  <div style={{ position: 'absolute', top: '-13px', left: '50%', transform: 'translateX(-50%)', background: 'var(--color-primary)', color: '#fff', fontSize: '11px', fontWeight: 700, padding: '4px 12px', borderRadius: '100px', whiteSpace: 'nowrap' }}>
                    Recommandé
                  </div>
                )}
                <h3 style={{ fontSize: '17px', fontWeight: 700, color: p.highlight ? '#fff' : 'var(--color-text)', marginBottom: '6px' }}>{p.name}</h3>
                <p style={{ fontSize: '13px', color: p.highlight ? 'rgba(255,255,255,0.5)' : 'var(--color-text-secondary)', marginBottom: '18px' }}>{p.desc}</p>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginBottom: '24px' }}>
                  <span style={{ fontSize: '34px', fontWeight: 800, color: p.highlight ? '#fff' : 'var(--color-text)', lineHeight: 1 }}>{p.price}</span>
                  <span style={{ fontSize: '13px', color: p.highlight ? 'rgba(255,255,255,0.4)' : 'var(--color-text-muted)' }}>FCFA/mois</span>
                </div>
                <ul style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '24px', padding: 0, listStyle: 'none' }}>
                  {p.features.map((feat, j) => (
                    <li key={j} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: p.highlight ? 'rgba(255,255,255,0.75)' : 'var(--color-text-secondary)' }}>
                      <CheckCircle size={16} weight="fill" style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                      {feat}
                    </li>
                  ))}
                </ul>
                <Link to="/register" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px', padding: '12px', borderRadius: '12px', fontSize: '14px', fontWeight: 600, textDecoration: 'none', background: p.highlight ? 'var(--color-primary)' : 'color-mix(in srgb, var(--color-primary) 10%, transparent)', color: p.highlight ? '#fff' : 'var(--color-primary)', border: p.highlight ? 'none' : '1px solid color-mix(in srgb, var(--color-primary) 25%, transparent)', transition: 'opacity 0.2s, transform 0.2s' }}
                  onMouseEnter={(e) => { const el = e.currentTarget as HTMLElement; el.style.opacity = '0.88'; el.style.transform = 'translateY(-1px)' }}
                  onMouseLeave={(e) => { const el = e.currentTarget as HTMLElement; el.style.opacity = '1'; el.style.transform = 'none' }}>
                  {p.cta}
                  <ArrowUpRight size={15} weight="bold" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section ref={setAnimRef(12) as (el: HTMLElement | null) => void}
        style={{ padding: 'clamp(64px, 10vw, 96px) clamp(20px, 5vw, 48px)', background: 'var(--color-sidebar-bg)', textAlign: 'center' }}>
        <div style={{ maxWidth: '600px', margin: '0 auto' }}>
          <h2 style={{ fontSize: 'clamp(26px, 4vw, 44px)', fontWeight: 800, color: '#fff', marginBottom: '16px', letterSpacing: '-0.5px' }}>
            Prêt à transformer votre gestion ?
          </h2>
          <p style={{ fontSize: '16px', color: 'rgba(255,255,255,0.55)', marginBottom: '32px', lineHeight: 1.65 }}>
            Démarrez gratuitement et découvrez comment Naatalix simplifie votre gestion au quotidien. Sans carte bancaire requise.
          </p>
          <Link to="/register" style={{ display: 'inline-flex', alignItems: 'center', gap: '9px', padding: '16px 32px', borderRadius: '14px', background: 'var(--color-primary)', color: '#fff', fontWeight: 700, fontSize: '16px', textDecoration: 'none', boxShadow: '0 8px 32px color-mix(in srgb, var(--color-primary) 40%, transparent)', transition: 'transform 0.2s, box-shadow 0.2s' }}
            onMouseEnter={(e) => { const el = e.currentTarget as HTMLElement; el.style.transform = 'translateY(-2px)'; el.style.boxShadow = '0 14px 48px color-mix(in srgb, var(--color-primary) 55%, transparent)' }}
            onMouseLeave={(e) => { const el = e.currentTarget as HTMLElement; el.style.transform = 'none'; el.style.boxShadow = '0 8px 32px color-mix(in srgb, var(--color-primary) 40%, transparent)' }}>
            Créer mon compte gratuit
            <ArrowRight size={19} weight="bold" />
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer style={{ padding: '24px clamp(20px, 5vw, 48px)', background: 'var(--color-sidebar-bg)', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="12" height="12" viewBox="0 0 32 32" fill="none">
                <path d="M7 24V8L16 17L25 8V24" stroke="white" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span style={{ color: '#fff', fontWeight: 600, fontSize: '14px' }}>Naatalix</span>
          </div>
          <div style={{ display: 'flex', gap: '20px', fontSize: '13px' }}>
            {['CGU', 'Confidentialité', 'Support'].map((l, i) => (
              <Link key={i} to={['/terms', '/privacy', '/support'][i]}
                style={{ color: 'rgba(255,255,255,0.35)', textDecoration: 'none', transition: 'color 0.2s' }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.7)')}
                onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.35)')}>
                {l}
              </Link>
            ))}
          </div>
          <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.25)', margin: 0 }}>
            © {new Date().getFullYear()} Naatalix — ATAABA
          </p>
        </div>
      </footer>

      <style>{`
        @keyframes scrollHint {
          0%, 100% { transform: translateY(0); opacity: 1; }
          60% { transform: translateY(10px); opacity: 0.25; }
        }
      `}</style>
    </div>
  )
}

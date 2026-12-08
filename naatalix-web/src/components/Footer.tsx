import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="border-t border-border px-6 py-4 flex items-center justify-between flex-wrap gap-3 text-xs text-on-surface-variant bg-surface/50">
      <span>© 2026 ATAABA. Tous droits réservés.</span>
      <nav className="flex items-center gap-4">
        <Link to="/privacy" className="hover:text-on-surface transition-colors">Confidentialité</Link>
        <Link to="/terms" className="hover:text-on-surface transition-colors">Conditions d'utilisation</Link>
        <Link to="/help" className="hover:text-on-surface transition-colors">Aide</Link>
      </nav>
    </footer>
  )
}

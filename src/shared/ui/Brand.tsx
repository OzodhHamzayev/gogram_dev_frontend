import { Send } from 'lucide-react'

export function BrandMark({ className = '' }: { className?: string }) {
  return <span className={`brand-mark ${className}`} aria-hidden="true"><Send size={20} strokeWidth={2.15} /></span>
}

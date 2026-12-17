import type { ComponentProps } from 'react'
import Button from './Button'

export default function EditButton({ className = '', ...props }: ComponentProps<'button'>) {
  return (
    <Button variant="purple" className={`size-8 shrink-0 p-1 ${className}`} {...props}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-full">
        <path d="M4 20h4l11-11-4-4L4 16v4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="M13 7l4 4" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    </Button>
  )
}
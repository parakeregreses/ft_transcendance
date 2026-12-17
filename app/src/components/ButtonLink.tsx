import Link from 'next/link'
import type { ComponentProps } from 'react'
import { buttonBase, buttonVariants } from './Button'

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: keyof typeof buttonVariants
}

export default function ButtonLink({
  variant = 'purple',
  className = '',
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={`inline-block text-center ${buttonBase} ${buttonVariants[variant]} ${className}`}
      {...props}
    />
  )
}
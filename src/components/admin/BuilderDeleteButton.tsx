'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { deleteBuilder } from '@/app/admin/(protected)/builders/actions'

interface BuilderDeleteButtonProps {
  builderId: string
  builderName: string
}

type Mode = 'idle' | 'confirming' | 'deleting' | 'error'

export function BuilderDeleteButton({ builderId, builderName }: BuilderDeleteButtonProps) {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [isPending, startTransition] = useTransition()

  function handleDeleteClick() {
    setMode('confirming')
  }

  function handleCancel() {
    setMode('idle')
    setErrorMessage('')
  }

  function handleConfirm() {
    setMode('deleting')
    startTransition(async () => {
      const result = await deleteBuilder(builderId)
      if (result.success) {
        router.refresh()
      } else {
        setErrorMessage(result.error)
        setMode('error')
      }
    })
  }

  if (mode === 'idle') {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="text-red-600 hover:text-red-700 hover:bg-red-50"
        onClick={handleDeleteClick}
      >
        Delete
      </Button>
    )
  }

  if (mode === 'confirming') {
    return (
      <div className="flex flex-col gap-1.5">
        <p className="text-xs text-slate-700 max-w-48">
          Delete <strong>{builderName}</strong>? This will also remove all their communities,
          homes, and market profiles. This cannot be undone.
        </p>
        <div className="flex gap-1.5">
          <Button
            variant="destructive"
            size="sm"
            onClick={handleConfirm}
            disabled={isPending}
          >
            Yes, Delete
          </Button>
          <Button variant="ghost" size="sm" onClick={handleCancel}>
            Cancel
          </Button>
        </div>
      </div>
    )
  }

  if (mode === 'deleting') {
    return (
      <span className="text-xs text-slate-400 italic">Deleting…</span>
    )
  }

  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs text-red-600">{errorMessage}</p>
      <Button variant="ghost" size="sm" onClick={handleCancel}>
        Dismiss
      </Button>
    </div>
  )
}

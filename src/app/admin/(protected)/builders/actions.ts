'use server'

import { requireAdmin } from '@/lib/admin/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'

export type DeleteBuilderResult =
  | { success: true }
  | { success: false; error: string }

export async function deleteBuilder(id: string): Promise<DeleteBuilderResult> {
  try {
    await requireAdmin()
  } catch {
    return { success: false, error: 'You must be logged in as an admin.' }
  }

  const supabase = createAdminClient()

  const { error } = await supabase.from('builders').delete().eq('id', id)

  if (error) {
    console.error('deleteBuilder error:', error)
    return { success: false, error: 'Could not delete this builder. Please try again.' }
  }

  revalidatePath('/admin/builders')

  return { success: true }
}

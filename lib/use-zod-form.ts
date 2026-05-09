"use client"

import { useCallback, useMemo, useState } from "react"
import type { ZodSchema, ZodTypeDef } from "zod"

type Errors<T> = Partial<Record<keyof T, string>>

/**
 * Hook leve para validação inline com Zod.
 * - validateField: roda em onBlur por campo, exibe erro abaixo do input.
 * - validateAll: roda no submit, retorna { ok, data, errors }.
 * - setField: helper pra controlled inputs.
 */
export function useZodForm<T extends Record<string, unknown>>(
  schema: ZodSchema<T, ZodTypeDef, unknown>,
  initial: T,
) {
  const [values, setValues] = useState<T>(initial)
  const [errors, setErrors] = useState<Errors<T>>({})
  const [touched, setTouched] = useState<Partial<Record<keyof T, boolean>>>({})

  const setField = useCallback(<K extends keyof T>(key: K, val: T[K]) => {
    setValues(prev => ({ ...prev, [key]: val }))
    if (touched[key]) {
      setErrors(prev => {
        const { [key]: _drop, ...rest } = prev
        return rest as Errors<T>
      })
    }
  }, [touched])

  const validateField = useCallback(<K extends keyof T>(key: K) => {
    setTouched(prev => ({ ...prev, [key]: true }))
    const parsed = schema.safeParse(values)
    if (parsed.success) {
      setErrors(prev => {
        const { [key]: _drop, ...rest } = prev
        return rest as Errors<T>
      })
      return true
    }
    const fieldErrors = parsed.error.flatten().fieldErrors as Record<string, string[] | undefined>
    const msg = fieldErrors[key as string]?.[0]
    if (msg) setErrors(prev => ({ ...prev, [key]: msg }))
    return !msg
  }, [schema, values])

  const validateAll = useCallback((): { ok: true; data: T } | { ok: false; errors: Errors<T> } => {
    const parsed = schema.safeParse(values)
    if (parsed.success) {
      setErrors({})
      return { ok: true, data: parsed.data }
    }
    const fieldErrors = parsed.error.flatten().fieldErrors as Record<string, string[] | undefined>
    const next: Errors<T> = {}
    for (const k of Object.keys(fieldErrors)) {
      const msg = fieldErrors[k]?.[0]
      if (msg) (next as Record<string, string>)[k] = msg
    }
    setErrors(next)
    setTouched(prev => {
      const all = { ...prev }
      for (const k of Object.keys(next)) all[k as keyof T] = true
      return all
    })
    return { ok: false, errors: next }
  }, [schema, values])

  const isValid = useMemo(() => schema.safeParse(values).success, [schema, values])

  const reset = useCallback((next?: T) => {
    setValues(next ?? initial)
    setErrors({})
    setTouched({})
  }, [initial])

  return {
    values,
    errors,
    touched,
    setField,
    validateField,
    validateAll,
    isValid,
    reset,
  }
}

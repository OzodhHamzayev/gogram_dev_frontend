import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { TFunction } from 'i18next'
import { ApiError, service } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'

export function useViewer() {
  return useQuery({
    queryKey: keys.viewer,
    queryFn: () => service.getCurrentUser(),
    retry: false,
    staleTime: 60_000,
  })
}

export function useSignOut() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: () => service.signOut(),
    onSuccess: async () => {
      await client.cancelQueries()
      client.setQueryData(keys.viewer, null)
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== keys.viewer[0] })
    },
  })
}

export function accountError(error: unknown, t: TFunction, fallback = 'account.formFailed') {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'GOOGLE_UNAVAILABLE':
        return t('account.googleBackendUnavailable')
      case 'INVALID_EMAIL':
        return t('account.invalidEmail')
      case 'INVALID_CODE':
        return t('account.invalidCode')
      case 'OTP_TOO_SOON':
        return t('account.codeTooSoon')
      case 'TOO_MANY_ATTEMPTS':
        return t('account.tooManyAttempts')
      case 'API_UNAVAILABLE':
        return t('account.apiUnavailable')
      case 'NETWORK_ERROR':
        return t('account.networkError')
    }
  }

  return t(fallback)
}

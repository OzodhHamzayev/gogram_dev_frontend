import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Camera, Check, X } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { service } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'
import { Avatar } from '@/shared/ui/Avatar'
import { AccountPage } from '../auth/AccountPage'
import { accountError, useViewer } from '../auth/queries'

const photoTypes = ['image/jpeg', 'image/png', 'image/webp']

export function ProfilePage() {
  const { t } = useTranslation()
  const { data: me } = useViewer()
  const client = useQueryClient()
  const fileInput = useRef<HTMLInputElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const [draftName, setDraftName] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null)
  const [photoIssue, setPhotoIssue] = useState(false)
  const [nameIssue, setNameIssue] = useState(false)
  const previewUrl = preview?.url

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const save = useMutation({
    mutationFn: (values: { displayName: string; photo?: File }) => service.updateProfile(values),
    onSuccess: async (profile) => {
      await client.cancelQueries({ queryKey: keys.viewer })
      client.setQueryData(keys.viewer, profile)
      setDraftName(null)
      setPreview(null)
      setPhotoIssue(false)
    },
  })

  function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return

    save.reset()
    if (!photoTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
      setPhotoIssue(true)
      return
    }

    setPhotoIssue(false)
    setPreview({ file, url: URL.createObjectURL(file) })
  }

  const displayName = draftName ?? me?.displayName ?? ''
  const changed = displayName.trim() !== me?.displayName || Boolean(preview)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!changed || save.isPending) return
    if (displayName.trim().length < 2 || displayName.trim().length > 60) {
      setNameIssue(true)
      nameInput.current?.focus()
      return
    }

    save.mutate({ displayName: displayName.trim(), photo: preview?.file })
  }

  return (
    <AccountPage title={t('account.profile')} description={t('account.profileDescription')}>
      {me && (
        <form className="account-card account-profile-form" onSubmit={submit} noValidate>
          <div className="account-profile-photo">
            <Avatar person={{ ...me, avatarUrl: previewUrl ?? me.avatarUrl }} size={80} />
            <div className="account-profile-photo-actions">
              <button
                type="button" className="secondary-button" onClick={() => fileInput.current?.click()}
                disabled={save.isPending} aria-describedby="photo-hint"
              >
                <Camera size={17} aria-hidden="true" /> {t('account.changePhoto')}
              </button>
              {preview && (
                <button
                  type="button" className="icon-button" aria-label={t('account.removePreview')}
                  onClick={() => {
                    setPreview(null)
                    setPhotoIssue(false)
                  }}
                  disabled={save.isPending}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              )}
              <input ref={fileInput} type="file" accept={photoTypes.join(',')} onChange={selectPhoto} hidden />
              <p id="photo-hint">{t('account.photoHint')}</p>
              {photoIssue && <p role="alert" className="account-error">{t('account.invalidPhoto')}</p>}
            </div>
          </div>
          <div className="account-field">
            <label htmlFor="profile-name">{t('account.name')}</label>
            <input
              ref={nameInput} id="profile-name" autoComplete="name" value={displayName}
              maxLength={60} disabled={save.isPending} required
              aria-invalid={nameIssue} aria-describedby={nameIssue ? 'profile-name-error' : undefined}
              onChange={(event) => {
                setDraftName(event.currentTarget.value)
                setNameIssue(false)
                save.reset()
              }}
            />
            {nameIssue && <p id="profile-name-error" className="account-error">{t('account.invalidName')}</p>}
          </div>
          {save.isError && <p role="alert" className="account-error">{accountError(save.error, t)}</p>}
          <footer className="account-card-actions">
            {save.isSuccess && (
              <p className="account-success" role="status"><Check size={18} aria-hidden="true" /> {t('account.profileSaved')}</p>
            )}
            <button type="submit" className="primary-button" disabled={!changed || save.isPending}>
              {t(save.isPending ? 'account.saving' : 'account.save')}
            </button>
          </footer>
        </form>
      )}
    </AccountPage>
  )
}

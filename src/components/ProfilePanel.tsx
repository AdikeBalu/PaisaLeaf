import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Camera, CaretDown, Trash, UserCircle } from '@phosphor-icons/react'
import { useStore } from '../store/StoreProvider'
import { useUI } from '../store/UIContext'
import { DATE_FORMATS } from '../lib/date'
import { amountInputValue, formatIndianInput, parseAmount } from '../lib/format'
import { fileToAvatar } from '../lib/avatar'
import { DEFAULT_PROFILE } from '../lib/data'
import type { DateFormat } from '../types'

export function ProfilePanel() {
  const { data, updateProfile } = useStore()
  const { toast } = useUI()
  const fileRef = useRef<HTMLInputElement>(null)
  const profile = data.profile

  const [name, setName] = useState(profile.name)
  const [dateFormat, setDateFormat] = useState<DateFormat>(profile.dateFormat)
  const [budget, setBudget] = useState(
    profile.defaultMonthlyBudget > 0
      ? formatIndianInput(amountInputValue(profile.defaultMonthlyBudget))
      : '',
  )
  const [monthStartDay, setMonthStartDay] = useState(profile.monthStartDay)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setName(profile.name)
    setDateFormat(profile.dateFormat)
    setBudget(
      profile.defaultMonthlyBudget > 0
        ? formatIndianInput(amountInputValue(profile.defaultMonthlyBudget))
        : '',
    )
    setMonthStartDay(profile.monthStartDay)
  }, [profile.name, profile.dateFormat, profile.defaultMonthlyBudget, profile.monthStartDay])

  const avatarLetter = profile.name.trim().charAt(0).toUpperCase()

  const handleAvatar = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const avatar = await fileToAvatar(file)
      updateProfile({ avatar })
      toast('Profile photo updated.')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'That image could not be used.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const parsedBudget = budget.trim() ? parseAmount(budget) : 0
    updateProfile({
      name: name.trim(),
      dateFormat,
      defaultMonthlyBudget: Number.isFinite(parsedBudget) ? Math.max(parsedBudget, 0) : 0,
      monthStartDay,
    })
    toast('Profile updated.')
  }

  return (
    <form className="card settings-card profile-card" onSubmit={handleSubmit}>
      <div className="card-head">
        <div>
          <h2 className="card-title">Profile</h2>
        </div>
      </div>

      <div className="profile-identity">
        <div className="profile-avatar" data-empty={!profile.avatar}>
          {profile.avatar ? (
            <img src={profile.avatar} alt="" />
          ) : avatarLetter ? (
            <span aria-hidden="true">{avatarLetter}</span>
          ) : (
            <UserCircle size={34} aria-hidden="true" />
          )}
        </div>
        <div className="profile-avatar-actions">
          <input
            id="profile-name"
            className="input profile-name-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
            aria-label="Your name"
            maxLength={60}
            autoComplete="name"
          />
          <div className="profile-avatar-buttons">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
            >
              <Camera size={14} />
              {busy ? 'Processing…' : profile.avatar ? 'Change photo' : 'Add photo'}
            </button>
            {profile.avatar && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => updateProfile({ avatar: '' })}
              >
                <Trash size={14} />
                Remove
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="visually-hidden"
            onChange={(event) => {
              void handleAvatar(event.target.files?.[0])
              event.target.value = ''
            }}
            tabIndex={-1}
          />
        </div>
      </div>

      <div className="settings-field-grid">
        <div className="field">
          <label htmlFor="profile-default-budget">Default monthly budget</label>
          <input
            id="profile-default-budget"
            className="input"
            inputMode="decimal"
            value={budget}
            onChange={(event) => setBudget(formatIndianInput(event.target.value))}
            placeholder="e.g. 60,000"
          />
        </div>

        <div className="field">
          <label htmlFor="profile-date-format">Date format</label>
          <div className="select-field">
            <select
              id="profile-date-format"
              className="input select"
              value={dateFormat}
              onChange={(event) => setDateFormat(event.target.value as DateFormat)}
            >
              {DATE_FORMATS.map((format) => (
                <option key={format.key} value={format.key}>
                  {format.label}
                </option>
              ))}
            </select>
            <CaretDown size={15} aria-hidden="true" />
          </div>
        </div>

        <div className="field">
          <label htmlFor="profile-month-start">Financial month starts on</label>
          <div className="select-field">
            <select
              id="profile-month-start"
              className="input select"
              value={monthStartDay}
              onChange={(event) => setMonthStartDay(Number(event.target.value))}
            >
              {Array.from({ length: 28 }, (_, index) => index + 1).map((day) => (
                <option key={day} value={day}>
                  {day === 1 ? 'Day 1 (calendar month)' : `Day ${day}`}
                </option>
              ))}
            </select>
            <CaretDown size={15} aria-hidden="true" />
          </div>
        </div>
      </div>

      <div className="profile-actions">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            setName(DEFAULT_PROFILE.name)
            setDateFormat(DEFAULT_PROFILE.dateFormat)
            setBudget('')
            setMonthStartDay(DEFAULT_PROFILE.monthStartDay)
            updateProfile({ ...DEFAULT_PROFILE })
            toast('Profile reset.', 'info')
          }}
        >
          Reset
        </button>
        <button type="submit" className="btn btn-primary">
          Save
        </button>
      </div>
    </form>
  )
}

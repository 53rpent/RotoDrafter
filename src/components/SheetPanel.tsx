import { googleClientId } from '../lib/google.ts'
import type { ColumnRole, PlayerColumn, SheetSnapshot } from '../types.ts'
import type { UnmatchedPick } from '../lib/ownership.ts'

interface SheetPanelProps {
  open: boolean
  onClose: () => void
  spreadsheetUrl: string
  onSpreadsheetUrl: (value: string) => void
  signedIn: boolean
  sheet: SheetSnapshot | null
  columns: PlayerColumn[]
  roles: Record<string, ColumnRole>
  onRole: (columnId: string, role: ColumnRole) => void
  unmatched: UnmatchedPick[]
  conflicts: string[]
  loading: boolean
  error: string | null
  onSignIn: () => void
  onLoad: () => void
  onTab: (title: string) => void
}

const ROLES: { id: ColumnRole; label: string }[] = [
  { id: 'mine', label: 'Mine' },
  { id: 'other', label: 'Other' },
  { id: 'ignore', label: 'Ignore' },
]

export function SheetPanel(props: SheetPanelProps) {
  const { open, onClose } = props
  if (!open) return null
  return (
    <div className="drawer" role="dialog" aria-label="Google Sheet">
      <header className="drawer-head">
        <h2>Pick sheet</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </header>
      <div className="drawer-body">
        <p className="hint">
          Sign in with the Google account that can open your draft sheet. The app asks that account for read-only access to spreadsheets, and it does not use anyone else's files.
        </p>
        <div className="drawer-actions">
          <button type="button" className="primary" onClick={props.onSignIn} disabled={props.loading || !googleClientId()}>
            {props.signedIn ? 'Signed in' : 'Sign in with Google'}
          </button>
        </div>
        {googleClientId() ? null : (
          <p className="banner warn">Sign-in needs a Google client ID in .env before anyone can connect a sheet.</p>
        )}

        <label className="field">
          Spreadsheet link
          <input
            value={props.spreadsheetUrl}
            onChange={(event) => props.onSpreadsheetUrl(event.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/..."
            spellCheck={false}
          />
        </label>
        <div className="drawer-actions">
          <button type="button" className="primary" onClick={props.onLoad} disabled={props.loading}>
            {props.loading ? 'Loading sheet…' : 'Load sheet'}
          </button>
        </div>
        {props.error ? <p className="banner error">{props.error}</p> : null}

        {props.sheet ? (
          <>
            <p className="sheet-name">
              {props.sheet.spreadsheetTitle}
              {props.sheet.tabs.length > 1 ? (
                <select
                  aria-label="Sheet tab"
                  value={props.sheet.sheetTitle}
                  onChange={(event) => props.onTab(event.target.value)}
                >
                  {props.sheet.tabs.map((tab) => (
                    <option key={tab.sheetId} value={tab.title}>
                      {tab.title}
                    </option>
                  ))}
                </select>
              ) : (
                <span>{props.sheet.sheetTitle}</span>
              )}
            </p>
            {!Object.values(props.roles).includes('mine') ? (
              <p className="banner warn">Choose your column. Until you do, every listed pick shows as taken.</p>
            ) : null}
            <ul className="role-list">
              {props.columns.map((column) => {
                const role = props.roles[column.id] ?? 'other'
                return (
                  <li key={column.id}>
                    <div>
                      <strong>{column.header}</strong>
                      <span>{column.names.length} cards</span>
                    </div>
                    <div className="role-picks">
                      {ROLES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={role === item.id}
                          onClick={() => props.onRole(column.id, item.id)}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </li>
                )
              })}
            </ul>
            {props.conflicts.length > 0 ? (
              <p className="banner warn">
                Listed under you and someone else, shown as taken: {props.conflicts.slice(0, 12).join(', ')}
                {props.conflicts.length > 12 ? ` and ${props.conflicts.length - 12} more` : ''}.
              </p>
            ) : null}
            {props.unmatched.length > 0 ? (
              <div className="unmatched">
                <h3>Not in the cube ({props.unmatched.length})</h3>
                <ul>
                  {props.unmatched.slice(0, 40).map((pick) => (
                    <li key={`${pick.column}-${pick.name}`}>
                      <span>{pick.name}</span>
                      <span>{pick.column}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        ) : (
          <p className="hint">
            Drafter names are read from row 3. A column that is blank there is ignored. Cards under your column turn green, other columns turn red, and cube cards that are not listed stay yellow.
          </p>
        )}
      </div>
    </div>
  )
}

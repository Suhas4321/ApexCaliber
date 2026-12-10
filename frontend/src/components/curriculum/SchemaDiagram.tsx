/** Tables with their keys, and how they link: each foreign key is listed as "N rows here -> 1 row there".
 * Links are written out rather than drawn as lines, so they stay readable when the boxes wrap on a phone. */
import type { SchemaFigure, SchemaTable } from '../../api/learningTypes'

function Panel({ tables, label }: { tables: SchemaTable[]; label?: string }) {
  const links = tables.flatMap((t) => t.columns.filter((c) => c.ref).map((c) => ({ from: `${t.name}.${c.name}`, to: c.ref as string })))
  return (
    <section className="cv-schema__panel" aria-label={label}>
      {label && <p className="cv-schema__label">{label}</p>}
      <div className="cv-schema__tables">
        {tables.map((t) => (
          <table key={t.name} className="cv-schema__table">
            <caption>{t.name}</caption>
            <tbody>
              {t.columns.map((c) => (
                <tr key={c.name}>
                  <th scope="row">{c.name}</th>
                  <td className="cv-schema__type">{c.type}</td>
                  <td className="cv-schema__keys">
                    {c.key?.split(' ').map((k) => <span key={k} className="cv-schema__badge" data-key={k}>{k}</span>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      {links.length > 0 && (
        <ul className="cv-schema__links" aria-label="Links between tables">
          {links.map((l) => (
            <li key={l.from}>
              <code>{l.from}</code>
              <span className="cv-schema__to">
                <span className="cv-schema__rel" aria-hidden><b>N</b><i /><b>1</b></span>
                <span className="sr-only">: many rows point to one row in</span>
                <code>{l.to}</code>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function SchemaDiagram({ fig }: { fig: SchemaFigure }) {
  return (
    <div className="cv-stage cv-schema" data-zone="night" role="group" aria-label={fig.alt}>
      <Panel tables={fig.tables} label={fig.after ? 'Before' : undefined} />
      {fig.after && <Panel tables={fig.after} label="After" />}
    </div>
  )
}

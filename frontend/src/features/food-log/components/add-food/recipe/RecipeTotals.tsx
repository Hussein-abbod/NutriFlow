import type { RecipeTotals as Totals } from '../../../model/recipe';
import styles from './RecipeTotals.module.css';

export interface RecipeTotalsProps {
  totals: Totals;
}

const amount = (value: number) => (Math.round(value * 10) / 10).toLocaleString('en');

/** What the whole recipe gives: its weight, calories and macros. */
export function RecipeTotals({ totals }: RecipeTotalsProps) {
  const { total } = totals;
  const stats = [
    { key: 'calories', label: 'kcal', value: Math.round(total.calories).toLocaleString('en') },
    { key: 'protein', label: 'Protein', value: `${amount(total.protein)} g` },
    { key: 'carbs', label: 'Carbs', value: `${amount(total.carbs)} g` },
    { key: 'fat', label: 'Fat', value: `${amount(total.fat)} g` },
  ] as const;

  return (
    <section className={styles.card} aria-label="Total nutrition" aria-live="polite">
      <div className={styles.header}>
        <h3 className={styles.title}>Total nutrition</h3>
        <span className={styles.weight}>{amount(totals.grams)} g</span>
      </div>
      <dl className={styles.stats}>
        {stats.map((stat) => (
          <div key={stat.key} className={styles.stat} data-nutrient={stat.key}>
            <dt className={styles.label}>{stat.label}</dt>
            <dd className={styles.value}>{stat.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

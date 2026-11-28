import { useState } from 'react';
import { MACRO_KEYS, type NutrientKey, type NutritionSummary } from '../../model/nutrients';
import { FocusRing } from './FocusRing';
import { MacroDial } from './MacroDial';
import styles from './NutritionGaugeCard.module.css';

/**
 * Protein, carbs and fat as compact rows on the left, the big ring on the right (calories
 * by default). Pressing a macro moves it into the big ring; pressing it again goes back.
 */
export function NutritionGaugeCard({ summary }: { summary: NutritionSummary }) {
  const [focus, setFocus] = useState<NutrientKey>('calories');
  const focused = summary[focus];

  return (
    <section className={styles.card} aria-labelledby="nutrition-gauge-title">
      <div className={styles.header}>
        <h2 id="nutrition-gauge-title" className={styles.title}>
          {focused.label} remaining
        </h2>
        {focus !== 'calories' && (
          <button type="button" className={styles.back} onClick={() => setFocus('calories')}>
            Show calories
          </button>
        )}
      </div>

      <div className={styles.body}>
        <div className={styles.macros} role="group" aria-label="Macros">
          {MACRO_KEYS.map((key) => (
            <MacroDial
              key={key}
              nutrient={summary[key]}
              selected={focus === key}
              onSelect={() => setFocus(focus === key ? 'calories' : key)}
            />
          ))}
        </div>
        <div className={styles.ring}>
          <FocusRing nutrient={focused} />
        </div>
      </div>
    </section>
  );
}

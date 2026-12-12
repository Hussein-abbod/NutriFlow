import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import type { CommonAllergy } from '../constants';
import { allergiesSchema, type AllergiesFormValues } from '../schemas/allergiesSchema';

/**
 * The allergies form (onboarding step and profile sheet): common chips, "Custom" (opens a
 * field to type any other allergy) and "None". Picking an allergy or "Custom" turns "None"
 * off; picking "None" clears the rest. Submitting outputs the list for the API.
 */
export function useAllergiesForm(defaultValues: AllergiesFormValues) {
  const form = useForm<AllergiesFormValues, unknown, string[]>({
    resolver: zodResolver(allergiesSchema),
    defaultValues,
  });
  const selected = useController({ control: form.control, name: 'selected' });
  const none = useController({ control: form.control, name: 'none' });
  const isNone = none.field.value;
  const [isCustom, setCustom] = useState(() => defaultValues.other.trim() !== '');
  const focusCustom = useRef(false);

  // Opening "Custom" puts the cursor in its field, ready to type.
  useEffect(() => {
    if (isCustom && focusCustom.current) {
      focusCustom.current = false;
      form.setFocus('other');
    }
  }, [isCustom, form]);

  const isSelected = (allergy: CommonAllergy) => selected.field.value.includes(allergy);

  const toggleAllergy = (allergy: CommonAllergy) => {
    const current = selected.field.value;
    if (isNone) none.field.onChange(false);
    selected.field.onChange(
      current.includes(allergy)
        ? current.filter((name) => name !== allergy)
        : [...current, allergy],
    );
  };

  const toggleCustom = () => {
    if (isCustom) {
      form.setValue('other', '');
      form.clearErrors('other');
    } else {
      if (isNone) none.field.onChange(false);
      focusCustom.current = true;
    }
    setCustom(!isCustom);
  };

  const toggleNone = () => {
    if (!isNone) {
      form.setValue('selected', []);
      form.setValue('other', '');
      form.clearErrors('other');
      setCustom(false);
    }
    none.field.onChange(!isNone);
  };

  return {
    form,
    isNone,
    isCustom,
    isSelected,
    toggleAllergy,
    toggleCustom,
    toggleNone,
    selectedName: selected.field.name,
    noneField: none.field,
  };
}

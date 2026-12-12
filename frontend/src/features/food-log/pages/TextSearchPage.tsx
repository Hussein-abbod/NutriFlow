import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router';
import { SubpageLayout } from '../components/SubpageLayout';
import { TextSearchPanel } from '../components/add-food/TextSearchPanel';
import { useAddFoodTarget, useOpenConfirm } from '../hooks/useAddFoodFlow';
import { foodLogPaths } from '../paths';

/** add_food_sheet.dart `TextFoodScreen` ("Add Food"): Search, Recent and My Foods tabs. */
export function TextSearchPage() {
  const { t } = useTranslation('foodLog');
  const target = useAddFoodTarget();
  const openConfirm = useOpenConfirm(target, 'text');
  const { key: sessionKey } = useLocation();
  if (!target) return <Navigate to={foodLogPaths.log} replace />;
  return (
    <SubpageLayout title={t('pages.addFood')} fallback={foodLogPaths.log}>
      <TextSearchPanel meal={target.meal} sessionKey={sessionKey} onReview={openConfirm} />
    </SubpageLayout>
  );
}

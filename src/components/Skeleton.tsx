import { cx } from '../lib/cx'

export const Skeleton = ({ className, round }: { className?: string; round?: boolean }) => (
  <span className={cx('skeleton block', round && 'rounded-full!', className)} aria-hidden />
)

import { BuyerPageSkeleton, OrderBodySkeleton } from '@/components/buyer/skeletons'

export default function Loading() {
  return <BuyerPageSkeleton title="Tu pedido"><OrderBodySkeleton /></BuyerPageSkeleton>
}

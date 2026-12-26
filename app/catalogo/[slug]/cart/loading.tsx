import { BuyerPageSkeleton, CartBodySkeleton } from '@/components/buyer/skeletons'

export default function Loading() {
  return <BuyerPageSkeleton title="Tu carrito"><CartBodySkeleton /></BuyerPageSkeleton>
}

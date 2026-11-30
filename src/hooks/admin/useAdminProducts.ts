'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { uploadMedia } from '@/lib/client/media'
import { DASHBOARD_STATS_QUERY_KEY } from '@/hooks/admin/useAdminDashboard'
import {
  fetchLowStockProducts,
  fetchProduct,
  fetchProducts,
  saveProduct,
  type PaginatedProducts,
  type ProductRecord,
} from '@/services/adminApi'

export const PRODUCTS_QUERY_KEY = ['admin-products']

export function useProducts(search = '', page = 1, limit = 100) {
  return useQuery<PaginatedProducts, Error>({
    queryKey: [...PRODUCTS_QUERY_KEY, search, page, limit],
    queryFn: () => fetchProducts(search, page, limit),
    placeholderData: keepPreviousData,
  })
}

export function useLowStockProducts(limit = 4) {
  return useQuery<PaginatedProducts, Error>({
    // Nested under PRODUCTS_QUERY_KEY so product saves invalidate it too.
    queryKey: [...PRODUCTS_QUERY_KEY, 'low-stock', limit],
    queryFn: () => fetchLowStockProducts(limit),
  })
}

export function useProduct(id: string) {
  return useQuery<ProductRecord, Error>({
    enabled: Boolean(id),
    queryKey: ['admin-product', id],
    queryFn: () => fetchProduct(id),
  })
}

export function useUpsertProduct() {
  const queryClient = useQueryClient()

  return useMutation<
    ProductRecord,
    Error,
    {
      id: string | null
      payload: Record<string, unknown>
      featuredFile?: File | null
      galleryFiles?: File[]
      galleryAlt: string
      galleryExistingIds?: number[]
      featuredAlt: string
    }
  >({
    mutationFn: async ({ featuredAlt, featuredFile, galleryAlt, galleryExistingIds, galleryFiles, id, payload }) => {
      let featuredImage = payload.featuredImage

      if (featuredFile) {
        const media = await uploadMedia(featuredFile, featuredAlt)
        featuredImage = media.id
      }

      const uploadedGallery = galleryFiles?.length
        ? await Promise.all(galleryFiles.map(async (file) => uploadMedia(file, galleryAlt)))
        : []

      if (!featuredImage) {
        throw new Error('La imagen principal es obligatoria')
      }

      return saveProduct(id, {
        ...payload,
        featuredImage,
        gallery: [...(galleryExistingIds ?? []), ...uploadedGallery.map((image) => image.id)],
      })
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_STATS_QUERY_KEY })
      if (variables.id) {
        void queryClient.invalidateQueries({ queryKey: ['admin-product', variables.id] })
      }
    },
  })
}

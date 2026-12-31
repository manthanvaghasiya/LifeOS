import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import API from '../services/api';
import { QUERY_KEYS } from '../lib/queryClient';

const useAssets = () => {
  const queryClient = useQueryClient();

  const { data: assets = [], isLoading: loading, refetch } = useQuery({
    queryKey: QUERY_KEYS.assets,
    queryFn: async () => {
      const res = await API.get('/assets');
      return Array.isArray(res.data) ? res.data : [];
    },
  });

  const addAsset = async (payload) => {
    try {
      const res = await API.post('/assets', payload);
      queryClient.setQueryData(QUERY_KEYS.assets, (prev = []) => [res.data, ...prev]);
      return res.data;
    } catch (error) {
      console.error('Failed to add asset:', error);
      return null;
    }
  };

  const updateAsset = async (id, payload) => {
    try {
      const res = await API.put(`/assets/${id}`, payload);
      queryClient.setQueryData(QUERY_KEYS.assets, (prev = []) =>
        prev.map((asset) => (asset._id === id ? res.data : asset))
      );
      return res.data;
    } catch (error) {
      console.error('Failed to update asset:', error);
      return null;
    }
  };

  const updateAssetPrice = async (id, payloadOrPrice) => {
    try {
      const body = typeof payloadOrPrice === 'object' && payloadOrPrice !== null
        ? payloadOrPrice
        : { newPrice: payloadOrPrice };
      const res = await API.put(`/assets/${id}/price`, body);
      queryClient.setQueryData(QUERY_KEYS.assets, (prev = []) =>
        prev.map((asset) => (asset._id === id ? res.data : asset))
      );
      return res.data;
    } catch (error) {
      console.error('Failed to update asset price:', error);
      return null;
    }
  };

  const replaceAsset = useCallback((updatedAsset) => {
    if (!updatedAsset?._id) return;
    queryClient.setQueryData(QUERY_KEYS.assets, (prev = []) =>
      prev.map((asset) => (asset._id === updatedAsset._id ? updatedAsset : asset))
    );
  }, [queryClient]);

  const removeAsset = async (id) => {
    try {
      await API.delete(`/assets/${id}`);
      queryClient.setQueryData(QUERY_KEYS.assets, (prev = []) =>
        prev.filter((asset) => asset._id !== id)
      );
      return true;
    } catch (error) {
      console.error('Failed to remove asset:', error);
      return false;
    }
  };

  const importAssets = async (payload) => {
    const res = await API.post('/assets/import', payload);
    if (Array.isArray(res.data?.assets)) {
      queryClient.setQueryData(QUERY_KEYS.assets, res.data.assets);
    }
    return res.data;
  };

  const refreshPrices = async (assetIds = null) => {
    const res = await API.post('/assets/refresh-prices', assetIds ? { assetIds } : {});
    if (Array.isArray(res.data?.assets)) {
      queryClient.setQueryData(QUERY_KEYS.assets, res.data.assets);
    }
    return res.data;
  };

  return {
    assets,
    addAsset,
    updateAsset,
    updateAssetPrice,
    replaceAsset,
    removeAsset,
    importAssets,
    refreshPrices,
    loading,
    refresh: refetch,
  };
};

export default useAssets;

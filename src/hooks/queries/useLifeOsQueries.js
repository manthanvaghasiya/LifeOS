import { useQuery } from '@tanstack/react-query';
import API from '../../services/api';
import { QUERY_KEYS } from '../../lib/queryClient';

const fetchData = (url) => async () => {
  const res = await API.get(url);
  return res.data;
};

export const useTransactionsQuery = (options = {}) =>
  useQuery({ queryKey: QUERY_KEYS.transactions, queryFn: fetchData('/transactions'), ...options });

export const useHabitsQuery = (options = {}) =>
  useQuery({ queryKey: QUERY_KEYS.habits, queryFn: fetchData('/habits'), ...options });

export const useTasksQuery = (options = {}) =>
  useQuery({ queryKey: QUERY_KEYS.tasks, queryFn: fetchData('/tasks'), ...options });

export const useGoalsQuery = (options = {}) =>
  useQuery({ queryKey: QUERY_KEYS.goals, queryFn: fetchData('/goals'), ...options });

export const useRoutinesQuery = (date, options = {}) =>
  useQuery({
    queryKey: QUERY_KEYS.routines(date),
    queryFn: fetchData(date ? `/routines?date=${date}` : '/routines'),
    ...options,
  });

export const useLeadsQuery = (options = {}) =>
  useQuery({ queryKey: QUERY_KEYS.leads, queryFn: fetchData('/leads'), ...options });

export const useHealthHistoryQuery = (options = {}) =>
  useQuery({ queryKey: QUERY_KEYS.healthHistory, queryFn: fetchData('/health/history'), ...options });

export const useAssetsQuery = (options = {}) =>
  useQuery({ queryKey: QUERY_KEYS.assets, queryFn: fetchData('/assets'), ...options });

export const useIposQuery = (options = {}) =>
  useQuery({ queryKey: QUERY_KEYS.ipos, queryFn: fetchData('/ipos'), ...options });

export const useRecurringQuery = (options = {}) =>
  useQuery({ queryKey: QUERY_KEYS.recurring, queryFn: fetchData('/recurring'), ...options });

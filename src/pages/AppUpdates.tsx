import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '../config/api';
import { Layout } from '../components/Layout';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Button } from '../components/ui/Button';
import { FormField, iosInputCls } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { reason } from '../utils/discountFormat';

interface Settings {
  /** null when the App Store couldn't be checked */
  storeVersion: string | null;
  releasedAt: string | null;
  minimumVersion: string | null;
}

const KEY = ['app-updates'];

/** Which iPhone app versions customers can still use. */
export const AppUpdates = () => {
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: KEY, queryFn: async (): Promise<Settings> => (await api.get('/app-updates')).data.data });
  return (
    <Layout>
      <PageHeader title="App updates" />
      {isLoading ? (
        <div className="flex justify-center py-16"><LoadingSpinner /></div>
      ) : isError || !data ? (
        <div className="py-12 text-center">
          <p className="mb-3 text-sm text-ios-secondary-label">Couldn't load this page.</p>
          <Button variant="secondary" onClick={() => refetch()}>Try again</Button>
        </div>
      ) : (
        <Form key={data.minimumVersion ?? ''} data={data} />
      )}
    </Layout>
  );
};

const Form = ({ data }: { data: Settings }) => {
  const queryClient = useQueryClient();
  const [version, setVersion] = useState(data.minimumVersion ?? '');
  const value = version.trim();
  const save = useMutation({
    mutationFn: async (): Promise<Settings> => (await api.put('/app-updates', { minimumVersion: value })).data.data,
    onSuccess: (next) => {
      queryClient.setQueryData(KEY, next);
      toast.success('Saved');
    },
    onError: (e) => toast.error(reason(e, "Couldn't save. Please try again.")),
  });

  return (
    <form
      className="max-w-lg bg-white rounded-ios shadow-ios p-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (value && !window.confirm(`Customers on versions older than ${value} won't be able to use the iPhone app until they update. Continue?`)) return;
        save.mutate();
      }}
    >
      <div className="flex justify-between gap-4 text-sm">
        <span className="text-ios-secondary-label">In the App Store</span>
        <span className="text-right font-medium text-ios-label">
          {data.storeVersion ?? "Couldn't check"}
          {data.storeVersion && data.releasedAt && <span className="block text-xs font-normal text-ios-secondary-label">{new Date(data.releasedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
        </span>
      </div>
      <FormField label="Oldest version allowed">
        <input aria-label="Oldest version allowed" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="Any version" maxLength={14} autoComplete="off" className={iosInputCls} />
        <p className="mt-1 text-xs text-ios-secondary-label">Customers on an older version must update before they can carry on. Leave it empty to allow every version.</p>
      </FormField>
      <div className="flex justify-end">
        <Button type="submit" disabled={save.isPending || value === (data.minimumVersion ?? '')}>{save.isPending ? 'Saving…' : 'Save'}</Button>
      </div>
    </form>
  );
};

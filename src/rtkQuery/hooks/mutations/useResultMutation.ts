// --- Mutations --- //
// Used to modify data //

import {
  useCreateResultMutation,
  useDeleteResultMutation,
  useSaveSessionResultsMutation,
  useUpdateResultMutation,
} from "@/rtkQuery/API/resultsApi";

export const useCreateResult = () => {
  return useCreateResultMutation();
};

export const useUpdateResult = () => {
  return useUpdateResultMutation();
};

export const useDeleteResult = () => {
  return useDeleteResultMutation();
};

export const useSaveSessionResults = () => {
  return useSaveSessionResultsMutation();
};
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    fetchBatchTests,
    fetchTestDetail,
    generateBatchTest,
    updateTestQuestion,
    reviseTestQuestion,
    deleteTestQuestion,
    publishTest,
    fetchTestResults,
    saveTestResults,
    deleteTest,
    fetchStudentTestResults,
    generateStudentRemedialSheet
} from "../api/testsApi.js";

export function useBatchTests(batchId) {
    return useQuery({
        queryKey: ["batchTests", batchId],
        queryFn: () => fetchBatchTests(batchId),
        enabled: !!batchId,
    });
}

export function useTestDetail(testId) {
    return useQuery({
        queryKey: ["testDetail", testId],
        queryFn: () => fetchTestDetail(testId),
        enabled: !!testId,
    });
}

export function useGenerateTest(batchId) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload) => generateBatchTest({ batchId, payload }),
        onSuccess: (createdTest) => {
            queryClient.invalidateQueries({ queryKey: ["batchTests", batchId] });
            queryClient.setQueryData(["testDetail", createdTest.id], createdTest);
        },
    });
}

export function useUpdateQuestion(testId, batchId) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ questionId, payload }) =>
            updateTestQuestion({ testId, questionId, payload }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["testDetail", testId] });
            if (batchId) {
                queryClient.invalidateQueries({ queryKey: ["batchTests", batchId] });
            }
        },
    });
}

export function useReviseQuestion(testId, batchId) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ questionId, instruction }) =>
            reviseTestQuestion({ testId, questionId, instruction }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["testDetail", testId] });
            if (batchId) {
                queryClient.invalidateQueries({ queryKey: ["batchTests", batchId] });
            }
        },
    });
}

export function useDeleteQuestion(testId, batchId) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (questionId) => deleteTestQuestion({ testId, questionId }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["testDetail", testId] });
            if (batchId) {
                queryClient.invalidateQueries({ queryKey: ["batchTests", batchId] });
            }
        },
    });
}

export function usePublishTest(batchId) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (testId) => publishTest(testId),
        onSuccess: (_, testId) => {
            queryClient.invalidateQueries({ queryKey: ["testDetail", testId] });
            queryClient.invalidateQueries({ queryKey: ["batchTests", batchId] });
            queryClient.invalidateQueries({ queryKey: ["testResults", testId] });
            queryClient.invalidateQueries({ queryKey: ["studentTestResults"] });
        },
    });
}

export function useTestResults(testId) {
    return useQuery({
        queryKey: ["testResults", testId],
        queryFn: () => fetchTestResults(testId),
        enabled: !!testId,
    });
}

export function useSaveTestResults(testId, batchId) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (results) => saveTestResults({ testId, results }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["testResults", testId] });
            queryClient.invalidateQueries({ queryKey: ["testDetail", testId] });
            queryClient.invalidateQueries({ queryKey: ["studentTestResults"] });
            if (batchId) {
                queryClient.invalidateQueries({ queryKey: ["batchTests", batchId] });
            }
        },
    });
}

export function useDeleteTest(batchId) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (testId) => deleteTest(testId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["batchTests", batchId] });
        },
    });
}


export function useStudentTestResults(studentId) {
    return useQuery({
        queryKey: ["studentTestResults", studentId],
        queryFn: () => fetchStudentTestResults(studentId),
        enabled: !!studentId,
    });
}


export function useStudentRemedialSheet() {
  return useMutation({
    mutationFn: ({ testId, studentId }) =>
      generateStudentRemedialSheet(testId, studentId),
  });
}

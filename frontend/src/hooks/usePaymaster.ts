"use client";

import { useMemo } from "react";
import { useSendCalls, useCallsStatus } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { encodeFunctionData, type Abi, type Address } from "viem";

const paymasterUrl = process.env.NEXT_PUBLIC_PAYMASTER_URL || "";

/**
 * Hook that wraps useSendCalls with paymaster capabilities for gasless transactions.
 * Falls back to regular (gas-paying) calls if no paymaster URL is configured.
 */
export function usePaymasterSendCalls() {
  const { sendCalls, data: callsData, isPending, reset, error } = useSendCalls();

  const callsId = typeof callsData === "string" ? callsData : callsData?.id;

  const { data: callsStatus } = useCallsStatus({
    id: callsId as string,
    query: { enabled: !!callsId, refetchInterval: 1_000 },
  });

  const isConfirming = callsStatus?.status === "pending";
  const isConfirmed = callsStatus?.status === "success";

  const capabilities = useMemo(() => {
    if (!paymasterUrl) return undefined;
    return {
      [baseSepolia.id]: {
        paymasterService: {
          url: paymasterUrl,
        },
      },
    };
  }, []);

  function sendContractCall(params: {
    address: Address;
    abi: Abi;
    functionName: string;
    args: unknown[];
  }) {
    const data = encodeFunctionData({
      abi: params.abi,
      functionName: params.functionName,
      args: params.args,
    });

    sendCalls({
      calls: [
        {
          to: params.address,
          data,
        },
      ],
      capabilities,
    });
  }

  return {
    sendContractCall,
    isPending,
    isConfirming,
    isConfirmed,
    reset,
    error,
    callsId,
  };
}

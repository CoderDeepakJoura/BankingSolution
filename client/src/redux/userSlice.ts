// store/userSlice.ts
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface UserState {
  name: string;
  branchid: number;
  branchCode?: string;
  branch_name?: string;
  email?: string;
  address?: string;
  contact?: string;
  workingdate?: string;
  sessionInfo: string;
  sessionId: number;
  isFirstSession: string;
  firstSessionFromDate: string;
  firstSessionToDate: string;
  sessionFromDate: string;
  sessionToDate: string;
  isSu: boolean;
  isMainBranch: boolean;
  branchGstNo: string;
  branchStateId: number;
  lastSeenVersion: string;
  userId: number;
  enableIBTransactions: boolean;
  allowGSTDeduction: boolean;
  showBankFDModule: boolean;
  showPayrollModule: boolean;
  showAgentModule: boolean;
  showInventoryModule: boolean;
}

const initialState: UserState = {
  name: "User",
  branchid: 0,
  isFirstSession: "False",
  firstSessionFromDate: "",
  firstSessionToDate: "",
  sessionFromDate: "",
  sessionToDate: "",
  sessionInfo: "",
  sessionId: 0,
  isSu: false,
  isMainBranch: false,
  branchGstNo: "",
  branchStateId: 0,
  lastSeenVersion: "0.0.0",
  userId: 0,
  enableIBTransactions: true,
  allowGSTDeduction: true,
  showBankFDModule: false,
  showPayrollModule: false,
  showAgentModule: false,
  showInventoryModule: false,
};

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUser: (
      state,
      action: PayloadAction<Partial<UserState>>
    ) => {
      return { ...state, ...action.payload };
    },
    clearUser: (state) => {
      state.name = "User";
      state.email = "";
      state.branch_name = "";
      state.address = "";
      state.contact = "";
      state.workingdate = "";
      state.branchid = 0;
      state.sessionInfo = "";
      state.sessionId = 0;
      state.isFirstSession = "False";
      state.firstSessionFromDate = "";
      state.firstSessionToDate = "";
      state.sessionFromDate = "";
      state.sessionToDate = "";
      state.isSu = false;
      state.isMainBranch = false;
      state.branchGstNo = "";
      state.branchStateId = 0;
      state.lastSeenVersion = "0.0.0";
      state.userId = 0;
      state.enableIBTransactions = true;
      state.allowGSTDeduction = true;
      state.showBankFDModule = false;
      state.showPayrollModule = false;
      state.showAgentModule = false;
      state.showInventoryModule = false;
    },
  },
});

export const { setUser, clearUser } = userSlice.actions;
export default userSlice.reducer;


import { useEffect, useState } from "react";
import {
  CreditCard,
  Plus,
  X,
  IndianRupee,
} from "lucide-react";

import api from "../services/api";

const getInitialForm = () => ({
  memberId: "",
  membershipId: "",
  amount: "",
  paymentMethod: "cash",
  paymentDate: new Date().toISOString().split("T")[0],
  transactionId: "",
  notes: "",
});

const formatCurrency = (amount) =>
  Number(amount || 0).toLocaleString("en-IN");

const Payments = () => {
  const [payments, setPayments] = useState([]);
  const [members, setMembers] = useState([]);
  const [memberships, setMemberships] = useState([]);

  const [modal, setModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [membershipsLoading, setMembershipsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [selectedMember, setSelectedMember] = useState("");
  const [form, setForm] = useState(getInitialForm);

  const selectedMembership = memberships.find(
    (membership) => membership._id === form.membershipId
  );

  const membershipAmount = Number(
    selectedMembership?.membershipAmount || 0
  );

  const paidAmount = Number(
    selectedMembership?.paidAmount || 0
  );

  const pendingAmount = Number(
    selectedMembership?.pendingAmount || 0
  );

  // Fetch payments
  const fetchPayments = async () => {
    try {
      setLoading(true);

      const response = await api.get("/payments?limit=100");

      const paymentList =
        response.data?.data?.payments || [];

      const validPayments = paymentList.filter(
        (payment) => payment.member?._id
      );

      setPayments(validPayments);
    } catch (error) {
      console.error("Fetch payments error:", error);
      setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch active members
  const fetchMembers = async () => {
    try {
      const response = await api.get(
        "/members?status=active&limit=100"
      );

      setMembers(response.data?.data?.members || []);
    } catch (error) {
      console.error("Fetch members error:", error);
      setMembers([]);
    }
  };

  // Fetch membership-wise payment summary
  const fetchMemberships = async (memberId) => {
    if (!memberId) {
      setMemberships([]);
      return;
    }

    try {
      setMembershipsLoading(true);
      setMemberships([]);

      const response = await api.get(
        `/payments/member/${memberId}/summary`
      );

      const membershipList =
        response.data?.data?.memberships || [];

      // Convert summary data into membership dropdown format
      const formattedMemberships = membershipList
        .filter(
          (membership) => membership.status !== "cancelled"
        )
        .map((membership) => ({
          ...membership,
          _id: membership.membershipId,
          amount: membership.membershipAmount,
        }));

      setMemberships(formattedMemberships);
    } catch (error) {
      console.error(
        "Fetch membership summary error:",
        error.response?.data || error
      );

      setMemberships([]);
    } finally {
      setMembershipsLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
    fetchMembers();
  }, []);

  // Handle member selection
  const handleMemberChange = async (memberId) => {
    setSelectedMember(memberId);

    setForm((prev) => ({
      ...prev,
      memberId,
      membershipId: "",
      amount: "",
    }));

    await fetchMemberships(memberId);
  };

  // Handle membership selection
  const handleMembershipChange = (membershipId) => {
    setForm((prev) => ({
      ...prev,
      membershipId,
      amount: "",
    }));
  };

  // Reset form
  const resetForm = () => {
    setForm(getInitialForm());
    setSelectedMember("");
    setMemberships([]);
  };

  // Close modal
  const closeModal = () => {
    if (submitting) return;

    setModal(false);
    resetForm();
  };

  // Handle payment submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submitting) return;

    if (!form.memberId || !form.membershipId) {
      alert("Please select member and membership");
      return;
    }

    const enteredAmount = Number(form.amount);

    if (
      !Number.isFinite(enteredAmount) ||
      enteredAmount <= 0
    ) {
      alert("Please enter a valid payment amount");
      return;
    }

    if (enteredAmount > pendingAmount) {
      alert(
        `Payment cannot be greater than pending amount ₹${formatCurrency(
          pendingAmount
        )}`
      );
      return;
    }

    try {
      setSubmitting(true);

      await api.post("/payments", {
        ...form,
        amount: enteredAmount,
      });

      setModal(false);
      resetForm();

      await fetchPayments();

      alert("Payment added successfully");
    } catch (error) {
      const errorData = error.response?.data;

      if (errorData?.data?.pendingAmount !== undefined) {
        alert(
          `${errorData.message}\nCurrent pending amount: ₹${formatCurrency(
            errorData.data.pendingAmount
          )}`
        );

        // Refresh latest pending amount
        await fetchMemberships(form.memberId);
      } else {
        alert(
          errorData?.message || "Failed to add payment"
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Payments
          </h1>

          <p className="text-sm text-slate-500 mt-1">
            Track all manual gym fee payments
          </p>
        </div>

        <button
          onClick={() => setModal(true)}
          className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center gap-2 font-semibold shadow-sm transition"
        >
          <Plus size={18} />
          Add Payment
        </button>
      </div>

      {/* Payments Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-slate-500">
            Loading payments...
          </div>
        ) : payments.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-blue-50 flex items-center justify-center">
              <CreditCard size={30} className="text-blue-600" />
            </div>

            <p className="font-medium text-slate-700">
              No payments found.
            </p>

            <p className="text-sm text-slate-400 mt-1">
              Recorded payments will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px]">
              <thead>
                <tr className="border-b border-slate-200 text-left bg-slate-50">
                  <th className="px-5 py-4 text-xs text-slate-500 uppercase tracking-wider">
                    Member
                  </th>

                  <th className="px-5 py-4 text-xs text-slate-500 uppercase tracking-wider">
                    Membership
                  </th>

                  <th className="px-5 py-4 text-xs text-slate-500 uppercase tracking-wider">
                    Amount
                  </th>

                  <th className="px-5 py-4 text-xs text-slate-500 uppercase tracking-wider">
                    Method
                  </th>

                  <th className="px-5 py-4 text-xs text-slate-500 uppercase tracking-wider">
                    Date
                  </th>
                </tr>
              </thead>

              <tbody>
                {payments.map((payment) => (
                  <tr
                    key={payment._id}
                    className="border-b border-slate-100 hover:bg-slate-50 transition"
                  >
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">
                        {payment.member.fullName}
                      </p>

                      <p className="text-xs text-slate-500 mt-1">
                        {payment.member.memberId}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-600">
                      {payment.membership?.planName || "N/A"}
                    </td>

                    <td className="px-5 py-4">
                      <span className="text-emerald-600 font-semibold">
                        ₹{formatCurrency(payment.amount)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium capitalize">
                        {payment.paymentMethod?.replace(
                          "_",
                          " "
                        ) || "N/A"}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-500">
                      {payment.paymentDate
                        ? new Date(
                            payment.paymentDate
                          ).toLocaleDateString("en-IN")
                        : "N/A"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Payment Modal */}
      {modal && (
        <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto">

            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-lg text-slate-900">
                  Add Payment
                </h2>

                <p className="text-xs text-slate-500 mt-1">
                  Record a manual gym fee payment
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-5 space-y-4"
            >

              {/* Member */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Select Member
                </label>

                <select
                  required
                  value={selectedMember}
                  onChange={(e) =>
                    handleMemberChange(e.target.value)
                  }
                  className="input"
                  disabled={submitting}
                >
                  <option value="">Select Member</option>

                  {members.map((member) => (
                    <option
                      key={member._id}
                      value={member._id}
                    >
                      {member.fullName} — {member.memberId}
                    </option>
                  ))}
                </select>
              </div>

              {/* Membership */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Select Membership
                </label>

                <select
                  required
                  value={form.membershipId}
                  onChange={(e) =>
                    handleMembershipChange(e.target.value)
                  }
                  className="input"
                  disabled={
                    !selectedMember ||
                    membershipsLoading ||
                    submitting
                  }
                >
                  <option value="">
                    {membershipsLoading
                      ? "Loading payment details..."
                      : "Select Membership"}
                  </option>

                  {memberships.map((membership) => (
                    <option
                      key={membership._id}
                      value={membership._id}
                    >
                      {membership.planName} — ₹
                      {formatCurrency(
                        membership.membershipAmount
                      )}
                    </option>
                  ))}
                </select>

                {selectedMember &&
                  !membershipsLoading &&
                  memberships.length === 0 && (
                    <p className="text-xs text-red-500 mt-2">
                      No valid membership found for this member.
                    </p>
                  )}
              </div>

              {/* Payment Summary */}
              {selectedMembership && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Membership Payment Summary
                  </h3>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                      <p className="text-[11px] text-slate-500">
                        Total Fee
                      </p>

                      <p className="text-sm sm:text-base font-bold text-slate-900 mt-1">
                        ₹{formatCurrency(membershipAmount)}
                      </p>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                      <p className="text-[11px] text-slate-500">
                        Already Paid
                      </p>

                      <p className="text-sm sm:text-base font-bold text-emerald-600 mt-1">
                        ₹{formatCurrency(paidAmount)}
                      </p>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                      <p className="text-[11px] text-slate-500">
                        Pending
                      </p>

                      <p className={`text-sm sm:text-base font-bold mt-1 ${
                        pendingAmount > 0
                          ? "text-red-600"
                          : "text-emerald-600"
                      }`}>
                        ₹{formatCurrency(pendingAmount)}
                      </p>
                    </div>
                  </div>

                  {pendingAmount <= 0 && (
                    <p className="text-xs text-emerald-700 font-medium">
                      This membership is fully paid. No pending amount.
                    </p>
                  )}
                </div>
              )}

              {/* Amount + Method */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Pay Now (₹)
                  </label>

                  <div className="relative">
                    <IndianRupee
                      size={17}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      required
                      type="number"
                      min="0.01"
                      max={pendingAmount}
                      step="0.01"
                      placeholder={
                        selectedMembership
                          ? `Max ₹${formatCurrency(pendingAmount)}`
                          : "Enter amount"
                      }
                      value={form.amount}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          amount: e.target.value,
                        }))
                      }
                      className="input pl-9"
                      disabled={
                        !selectedMembership ||
                        pendingAmount <= 0 ||
                        submitting
                      }
                    />
                  </div>

                  {selectedMembership && pendingAmount > 0 && (
                    <p className="text-xs text-slate-500 mt-2">
                      Maximum payable: ₹
                      {formatCurrency(pendingAmount)}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Payment Method
                  </label>

                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        paymentMethod: e.target.value,
                      }))
                    }
                    className="input"
                    disabled={submitting}
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">
                      Bank Transfer
                    </option>
                    <option value="card">Card</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              {/* Payment Date */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Payment Date
                </label>

                <input
                  type="date"
                  value={form.paymentDate}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      paymentDate: e.target.value,
                    }))
                  }
                  onClick={(e) =>
                    e.currentTarget.showPicker?.()
                  }
                  className="input cursor-pointer"
                  disabled={submitting}
                />
              </div>

              {/* Transaction ID */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Transaction ID
                </label>

                <input
                  placeholder="Transaction ID / Reference (optional)"
                  value={form.transactionId}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      transactionId: e.target.value,
                    }))
                  }
                  className="input"
                  disabled={submitting}
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Notes
                </label>

                <textarea
                  rows="3"
                  placeholder="Notes (optional)"
                  value={form.notes}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      notes: e.target.value,
                    }))
                  }
                  className="input resize-none"
                  disabled={submitting}
                />
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={
                  submitting ||
                  membershipsLoading ||
                  !selectedMembership ||
                  pendingAmount <= 0
                }
                className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting
                  ? "Saving Payment..."
                  : pendingAmount <= 0 && selectedMembership
                    ? "Membership Fully Paid"
                    : "Save Payment"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payments;

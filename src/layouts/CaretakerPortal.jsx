import { Navigate, Route, Routes } from "react-router-dom";
import { useState } from "react";
import ChangePasswordModal from "../components/ChangePasswordModal";
import SideMenu from "../components/SideMenu";
import CaretakerHomePage from "../pages/caretaker/CaretakerHomePage";
import CaretakerChildrenPage from "../pages/caretaker/CaretakerChildrenPage";
import CaretakerAdmissionPage from "../pages/caretaker/CaretakerAdmissionPage";
import CaretakerChildProfilePage from "../pages/caretaker/CaretakerChildProfilePage";
import UserProfilePage from "../pages/users/UserProfilePage";
import useChildren from "../hooks/useChildren";
import useCaretakerChildren from "../hooks/useCaretakerChildren";
import useRequests from "../hooks/useRequests";

export default function CaretakerPortal({ currentUser, logOut, onChangePassword }) {
  const { children: localChildren, payChildPaymentRecord } = useChildren(currentUser.role);
  const { requests } = useRequests("child");
  const {
    children: myChildren,
    isLoading: isLoadingChildren,
    error: childrenError,
    searchChild,
    getChild,
    createChildEnrollmentRequest,
    requestChildRemoval,
    searchAvailableCaretakers,
    addAuthorizedCaretaker,
    removeAuthorizedCaretaker,
  } = useCaretakerChildren();
  const caretaker = {
    ...currentUser,
    id: currentUser.username,
    address: currentUser.address || currentUser.mailingAddress || "",
  };
  const isPrimaryCaretaker = myChildren.length > 0;
  const [isModalOpen, setIsModalOpen] = useState(Boolean(currentUser.mustChangePassword));

  return (
    <div className="app-layout">
      <SideMenu
        currentUser={currentUser}
        logOut={logOut}
        onOpenPasswordModal={() => setIsModalOpen(true)}
        role="Caretaker"
        isPrimaryCaretaker={isPrimaryCaretaker}
      />
      <ChangePasswordModal
        isOpen={isModalOpen}
        isRequired={Boolean(currentUser.mustChangePassword)}
        onClose={() => setIsModalOpen(false)}
        onChangePassword={(current, next) => onChangePassword(current, next)}
      />
      <main>
        <Routes>
          <Route index element={<CaretakerHomePage currentUser={{ ...caretaker, isPrimaryCaretaker }} children={myChildren} />} />
          <Route path="profile" element={<UserProfilePage users={[caretaker]} currentUser={caretaker} isSelfProfile backPath="/caretaker" />} />
          <Route path="children" element={<CaretakerChildrenPage children={myChildren} onSearch={searchChild} isLoading={isLoadingChildren} error={childrenError} />} />
          <Route path="children/:firstName/:lastName/profile" element={isLoadingChildren ? <p role="status">Loading children...</p> : isPrimaryCaretaker ? <CaretakerChildProfilePage getChild={getChild} localChildren={localChildren} requestChildRemoval={requestChildRemoval} requests={requests} users={[caretaker]} payChildPaymentRecord={payChildPaymentRecord} searchAvailableCaretakers={searchAvailableCaretakers} addAuthorizedCaretaker={addAuthorizedCaretaker} removeAuthorizedCaretaker={removeAuthorizedCaretaker} /> : <Navigate to="/caretaker/children" replace />} />
          <Route path="requests/new" element={<CaretakerAdmissionPage currentUser={caretaker} addRequest={createChildEnrollmentRequest} />} />
          <Route path="*" element={<Navigate to="/caretaker" replace />} />
        </Routes>
      </main>
    </div>
  );
}

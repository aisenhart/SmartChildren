import { matchPath, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useState } from "react";
import ChangePasswordModal from "../components/ChangePasswordModal";
import SideMenu from "../components/SideMenu";
import CaretakerHomePage from "../pages/caretaker/CaretakerHomePage";
import CaretakerChildrenPage from "../pages/caretaker/CaretakerChildrenPage";
import CaretakerAdmissionPage from "../pages/caretaker/CaretakerAdmissionPage";
import CaretakerChildProfilePage from "../pages/caretaker/CaretakerChildProfilePage";
import UserProfilePage from "../pages/users/UserProfilePage";
import useCaretakerChildren from "../hooks/useCaretakerChildren";

export default function CaretakerPortal({ currentUser, logOut, onChangePassword }) {
  const { pathname, key } = useLocation();
  const listRoute = matchPath("/caretaker", pathname) || matchPath("/caretaker/children", pathname);
  const {
    children: myChildren,
    isLoading: isLoadingChildren,
    error: childrenError,
    refreshChildren,
    searchChild,
    getChild,
    createChildEnrollmentRequest,
    requestChildRemoval,
    addAuthorizedCaretaker,
    removeAuthorizedCaretaker,
  } = useCaretakerChildren(listRoute ? key : null);
  const caretaker = {
    ...currentUser,
    id: currentUser.username,
    address: currentUser.address || currentUser.mailingAddress || "",
  };
  const isPrimaryCaretaker = myChildren.length > 0;
  const [isModalOpen, setIsModalOpen] = useState(Boolean(currentUser.mustChangePassword));

  const childListStatus = isLoadingChildren ? <p role="status">Loading children…</p> : childrenError ?
    <div role="alert">{childrenError} <button type="button" onClick={refreshChildren}>Retry</button></div> : null;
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
          <Route index element={childListStatus || <CaretakerHomePage currentUser={{ ...caretaker, isPrimaryCaretaker }} children={myChildren} />} />
          <Route path="profile" element={<UserProfilePage users={[caretaker]} currentUser={caretaker} isSelfProfile backPath="/caretaker" />} />
          <Route path="children" element={<CaretakerChildrenPage children={myChildren} onSearch={searchChild} onRetry={refreshChildren} isLoading={isLoadingChildren} error={childrenError} />} />
          <Route path="children/:firstName/:lastName/profile" element={<CaretakerChildProfilePage getChild={getChild} requestChildRemoval={requestChildRemoval} addAuthorizedCaretaker={addAuthorizedCaretaker} removeAuthorizedCaretaker={removeAuthorizedCaretaker} />} />
          <Route path="requests/new" element={<CaretakerAdmissionPage currentUser={caretaker} addRequest={createChildEnrollmentRequest} />} />
          <Route path="*" element={<Navigate to="/caretaker" replace />} />
        </Routes>
      </main>
    </div>
  );
}

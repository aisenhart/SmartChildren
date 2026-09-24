import { Navigate, Route, Routes } from "react-router-dom";
import { useState } from "react";
import ChangePasswordModal from "../components/ChangePasswordModal";
import SideMenu from "../components/SideMenu";
import CaretakerHomePage from "../pages/caretaker/CaretakerHomePage";
import CaretakerChildrenPage from "../pages/caretaker/CaretakerChildrenPage";
import CaretakerDirectoryPage from "../pages/caretaker/CaretakerDirectoryPage";
import CaretakerAdmissionPage from "../pages/caretaker/CaretakerAdmissionPage";
import ChildrenProfilePage from "../pages/children/ChildrenProfilePage";
import UserProfilePage from "../pages/users/UserProfilePage";
import useChildren from "../hooks/useChildren";
import useRequests from "../hooks/useRequests";
import useUsers from "../hooks/useUsers";

export default function CaretakerPortal({ currentUser, logOut, onChangePassword }) {
  const { children, payChildPaymentRecord, addChildCaretaker, removeChildCaretaker } = useChildren();
  const { requests, addRequest } = useRequests("child");
  const { users } = useUsers();
  const caretaker = users.find((user) => user.username === currentUser.username);
  const isPrimaryCaretaker = Boolean(caretaker?.isPrimaryCaretaker);
  const myChildren = children.filter(
    (child) => !child.isArchived && child.primaryCaretakerId === caretaker?.id
  );
  const [isModalOpen, setIsModalOpen] = useState(false);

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
        onClose={() => setIsModalOpen(false)}
        onChangePassword={(current, next) => onChangePassword(current, next, "Caretaker", currentUser.username)}
      />
      <main>
        <Routes>
          <Route index element={<CaretakerHomePage currentUser={caretaker} children={children} requests={requests} />} />
          <Route path="profile" element={<UserProfilePage users={users} currentUser={currentUser} isSelfProfile backPath="/caretaker" />} />
          <Route path="children" element={isPrimaryCaretaker ? <CaretakerChildrenPage children={myChildren} /> : <CaretakerDirectoryPage children={children} currentCaretaker={caretaker} />} />
          <Route path="children/:childId/profile" element={isPrimaryCaretaker ? <ChildrenProfilePage children={myChildren} users={users} payChildPaymentRecord={payChildPaymentRecord} addChildCaretaker={addChildCaretaker} removeChildCaretaker={removeChildCaretaker} basePath="/caretaker/children" /> : <Navigate to="/caretaker/children" replace />} />
          <Route path="requests/new" element={<CaretakerAdmissionPage currentUser={caretaker} addRequest={addRequest} />} />
          <Route path="*" element={<Navigate to="/caretaker" replace />} />
        </Routes>
      </main>
    </div>
  );
}

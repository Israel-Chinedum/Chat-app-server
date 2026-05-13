import {
  notificationModel,
  notificationStatusType,
  userModel,
} from "../Model/models.js";

export const sendFriendRequest = async (
  { socket, users, recipientId, userId },
  callback,
) => {
  // ====== DEFINE REQUEST NAME ======
  const name = "Friend Request";

  // ====== CHECK IF NOTIFICATION ALREADY EXISTS ======
  const notificationExists = await notificationModel.exists({
    senderId: userId,
    recipientId,
    name,
    type: "friend-request",
  });

  if (notificationExists) {
    callback({ status: "error", msg: "Request has already been sent!" });
    return;
  }

  // ====== CHECK IF USER HAS ALREADY RECEIVED A FRIEND REQUEST FROM RECIPIENT ======
  const alreadyRceivedRequest = await notificationModel.exists({
    senderId: recipientId,
    recipientId: userId,
    name,
    type: "friend-request",
  });

  if (alreadyRceivedRequest) {
    callback({
      status: "error",
      msg: "You've already received a friend request from this user!",
    });
    return;
  }

  // ====== GET DETAILS OF USER(THE ONE SENDING THE FRIEND REQUEST) ======
  const sender = await userModel
    .findOne({ chat_id: userId }, { username: 1, chat_id: 1 })
    .lean();

  // ==== GET RECIPIENT DETAILS(THE ONE RECIEVING THE FRIEND REQUEST) ======
  const recipient = await userModel
    .findOne({ chat_id: recipientId }, { username: 1, chat_id: 1 })
    .lean();

  // ====== SETUP REQUEST MESSAGE ======
  const msg = `You've just recieved a friend request from ${sender.username}`;

  // ====== SAVE FRIEND REQUEST TO NOTIFICATIONS COLLECTION IN DATABASE ======
  try {
    const notificationId = crypto.randomUUID();

    await notificationModel({
      senderId: userId,
      recipientId: [recipientId],
      notificationId,
      name,
      msg,
      date: new Date(),
      type: "friend-request",
      actionNeeded: true,
      status: notificationStatusType.PENDING,
      urgent: false,
    }).save();

    // ====== EMIT FRIEND REQUEST IN REAL TIME TO RECIPIENT ======
    const socketRecipientId = users.get(recipientId);
    socket.to(socketRecipientId).emit("notification", {
      name,
      username: sender.username,
      senderId: sender.chat_id,
      notificationId,
      msg,
      type: "friend-request",
      date: "now",
      actionNeeded: true,
    });

    callback({ status: "success", msg: "Friend request sent!" });
  } catch (error) {
    callback({ status: "error", msg: "Unable to send friend request!" });
    console.error(error);
  }
};

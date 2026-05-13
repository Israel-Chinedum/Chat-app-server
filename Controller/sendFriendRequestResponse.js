import {
  notificationModel,
  notificationStatusType,
  userModel,
} from "../Model/models.js";
import mongoose from "mongoose";

export const sendFriendRequestResponse = async (
  { socket, userId, recipientId, notificationId, users, response },
  callback,
) => {
  //   ====== CONFIRM THAT RESPONSE IS EITHER TRUE OR FALSE ======
  if (response !== true && response !== false) {
    callback({
      status: "error",
      msg: `Sorry you cannot respond to this request!`,
    });
    return console.error(`Response can only be either true or false!`);
  }

  if (!notificationId) {
    callback({
      status: "error",
      msg: `Unable to ${response === false ? "decline" : "accept"} friend request!`,
    });
    return console.error("Notification id not found!");
  }

  const user = await userModel.findOne({ chat_id: userId });

  // ====== SET NOTIFICATION NAME AND MESSAGE ======
  const name = "FRIEND REQUEST RESPONSE";
  const msg =
    response === true
      ? `Your friend request to ${user.username} was accepted`
      : response === false &&
        `Your friend request was declined by ${user?.username}!`;

  //   ====== SAVE RESPONSE TO NOTIFICATIONS COLLECTIOIN ======
  try {
    if (!recipientId) {
      throw new Error("RecipientId must be defined!");
    }

    await notificationModel({
      notificationId: crypto.randomUUID(),
      senderId: userId,
      recipientId: [recipientId],
      name,
      msg,
      date: new Date(),
      type: "friend-request",
      actionNeeded: false,
      status: response
        ? notificationStatusType.ACCEPTED
        : notificationStatusType.DECLINED,
      urgent: false,
    }).save();
  } catch (error) {
    callback({
      msg: `Unable to ${response === false ? "decline" : "accept"} friend request!`,
      status: "error",
    });
    return console.error(error);
  }

  // ====== START SESSION ======
  const session = await mongoose.startSession();

  try {
    // ====== START TRANSACTION ======
    session.startTransaction();

    // ====== DELETE THE NOTIFICATION THAT PROMPTED USER TO ACCEPT OR DECLINE REQUEST ======
    await notificationModel.deleteOne({ notificationId }, { session });

    if (response) {
      // ====== ADD NEW FRIEND TO USER1's (the person who accepted the friend request) FRIENDS ARRAY ======
      await userModel.updateOne(
        { chat_id: userId },
        { $addToSet: { friends: recipientId } },
        { session },
      );

      //   ====== ADD NEW FIREND TO USER2's (the person who sent the friend request) FRIENDS ARRAY ======
      await userModel.updateOne(
        { chat_id: recipientId },
        { $addToSet: { friends: userId } },
        { session },
      );
    }

    // ====== GET RECIPIENTS USERNAME ======
    const recipient = await userModel.findOne(
      { chat_id: recipientId },
      { username: 1 },
      { session },
    );

    // ====== COMMIT TRANSACTION ======
    await session.commitTransaction();
    callback({
      msg: `You've just ${response === false ? "declined" : "accepted"} ${recipient.username}'s friend request!`,
      status: "success",
    });
  } catch (error) {
    // ====== ABORT TRANSACTION ======
    await session.abortTransaction();
    callback({
      msg: `Unable to ${response === false ? "decline" : "accept"} friend request!`,
      status: "error",
    });
    console.error(error);
  } finally {
    // ====== END SESSION ======
    session.endSession();
  }

  // ====== EMIT FRIEND REQUEST RESPONSE TO SENDER(the one who sent the friend request) IN REAL TIME ======
  const socketRecipientId = users.get(recipientId);
  socket.to(socketRecipientId).emit("notification", {
    name,
    username: user.username,
    senderId: user.chat_id,
    msg: `Your friend request to ${user.username} was ${response === false ? "declined" : "accepted"}`,
    date: "now",
    actionNeeded: false,
    type: "friend-request",
  });
};

import { groupModel, mediaModel, userModel } from "../Model/models.js";
import { userGroups } from "./sendUserGroups.js";
import { allGroups } from "./sendGroups.js";
import { genGroupId } from "../gen-chat-id.js";

export const createGroup = async ({
  socket,
  userId,
  groupName,
  image,
  callback,
}) => {
  // ====== CHECK IF GROUP ALREADY EXISTS ======
  const groupExists = await groupModel.exists({ creator: userId, groupName });

  if (groupExists) {
    callback({
      msg: "You've already created a group with same name!",
      status: "error",
    });
    return;
  }

  const groupId = await genGroupId();

  // ====== CHECK IF AN IMAGE WAS ADDED IN ORDER TO SAVE IT ======
  if (typeof image !== "string") {
    const buffer = Buffer.from(image.buffer);
    try {
      await mediaModel({
        groupId,
        content_type: image.type,
        data: buffer,
        category: "group",
      }).save();
    } catch (error) {
      callback({ msg: "Unable to create group!", status: "error" });
      console.error(error);
      return;
    }
  }

  // ====== GET CREATOR USERNAME AND GROUPS ======
  const { username, groups } = await userModel.findOne(
    { chat_id: userId },
    { username: 1, groups: 1 },
  );

  // ====== SAVE GROUP TO DATABASE ======
  try {
    await groupModel({
      creator: userId,
      groupId,
      hasImage: typeof image !== "string" ? true : false,
      groupName,
      groupImage: image,
      groupMembers: [
        {
          memberId: userId,
          isAdmin: true,
        },
      ],
      Date: new Date(),
    }).save();
  } catch (error) {
    callback({ msg: "Unable to create group!", status: "error" });
    console.log("createGroup.js Error: ", error);
    return;
  }

  // ====== UPDATE USER GROUPLIST WITH NEW GROUP ======
  try {
    await userModel.updateOne(
      { chat_id: userId },
      { $push: { groups: groupId } },
    );
    userGroups(socket, userId);
    allGroups(socket, userId);
    callback({ msg: "Group has been created!", status: "success" });
  } catch (error) {
    callback({ msg: "Unable to create group!", status: "error" });
    console.error(error);
  }
};

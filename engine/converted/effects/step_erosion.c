#include "../original.h"

// 0050ff30
/* Erode: wear down the ground around a randomly shifted centre for 63 turns */

void step_erosion(T_object *object)

{
  uint uVar1;
  short sVar2;
  uint uVar3;
  uint uVar4;
  ushort local_a;

  sVar2 = *(short *)&object->field_0x6c + -1;
  *(short *)&object->field_0x6c = sVar2;
  if (sVar2 != 0) {
    if ((object->flags4 & 0x10) == 0) {
      play_sound(object,0xa9,2);
    }
    local_a = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    uVar4 = game_state.random * 0x24a1 + 0x24df;
    uVar1 = uVar4 >> 0xd;
    uVar4 = uVar1 | uVar4 * 0x80000;
    PART(DAT_00a69130,0,1) = (char)local_a;
    PART(DAT_00a69130,1,1) = (char)(local_a >> 8);
    PART(DAT_00a69130,0,1) = (char)DAT_00a69130 + (((byte)uVar1 & 7) - 4);
    uVar3 = uVar4 * 0x24a1 + 0x24df;
    uVar1 = uVar3 >> 0xd;
    game_state.random = uVar1 | uVar3 * 0x80000;
    PART(DAT_00a69130,1,1) = PART(DAT_00a69130,1,1) + (((byte)uVar1 & 7) - 4);
    erode_terrain(CONCAT22((short)(uVar4 >> 0x10),DAT_00a69130),4);
    return;
  }
  remove_object(object);
  return;
}

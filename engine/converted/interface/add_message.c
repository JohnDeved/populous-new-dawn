#include "../original.h"

// 00430bd0
/* Create a T_message tab; the oldest removable one, or oldest of a full kind, makes room */

uint32_t add_message(byte param_1)

{
  bool bVar1;
  T_message *pmVar2;
  uint uVar3;
  int iVar4;
  int iVar5;
  int iVar6;
  sbyte local_d;
  int local_8;

  iVar4 = 0;
  pmVar2 = messages;
  bVar1 = false;
  local_d = -1;
  do {
    if (pmVar2->kind == 0) {
      bVar1 = true;
      local_d = (sbyte)iVar4;
      break;
    }
    iVar4 = iVar4 + 1;
    pmVar2 = pmVar2 + 1;
  } while (iVar4 < 0x20);
  iVar4 = 0;
  if (!bVar1) {
    iVar5 = 0;
    pmVar2 = messages;
    do {
      if (((pmVar2->kind != 0) && ((pmVar2->flags & 1) != 0)) && (iVar5 < pmVar2->age)) {
        iVar5 = pmVar2->age;
        local_8 = iVar4;
      }
      iVar4 = iVar4 + 1;
      pmVar2 = pmVar2 + 1;
    } while (iVar4 < 0x20);
    iVar4 = (int)(sbyte)local_8;
    bVar1 = true;
    (&DAT_00683b88)[(char)messages[iVar4].kind] = (&DAT_00683b88)[(char)messages[iVar4].kind] + -1;
    message_count = message_count + -1;
    if ((message_kinds[(char)messages[iVar4].kind].alert_sort != 0) &&
       ((messages[iVar4].flags & 0x10000) == 0)) {
      remember_closed_alert(messages + iVar4);
    }
    messages[iVar4].kind = 0;
    local_d = (sbyte)local_8;
  }
  iVar4 = 0;
  if (bVar1) {
    iVar5 = (int)(char)param_1;
    if ((message_kinds[iVar5].maximum != 0) &&
       ((char)message_kinds[iVar5].maximum <= (char)(&DAT_00683b88)[iVar5])) {
      iVar6 = 0;
      pmVar2 = messages;
      do {
        if ((pmVar2->kind == param_1) && (iVar6 < pmVar2->age)) {
          iVar6 = pmVar2->age;
          local_8 = iVar4;
        }
        iVar4 = iVar4 + 1;
        pmVar2 = pmVar2 + 1;
      } while (iVar4 < 0x20);
      iVar4 = (int)(sbyte)local_8;
      (&DAT_00683b88)[(char)messages[iVar4].kind] = (&DAT_00683b88)[(char)messages[iVar4].kind] + -1
      ;
      message_count = message_count + -1;
      if ((message_kinds[(char)messages[iVar4].kind].alert_sort != 0) &&
         ((messages[iVar4].flags & 0x10000) == 0)) {
        remember_closed_alert(messages + iVar4);
      }
      messages[iVar4].kind = 0;
    }
    iVar4 = (int)local_d;
    pmVar2 = messages + iVar4;
    for (iVar6 = 0xb; iVar6 != 0; iVar6 = iVar6 + -1) {
      pmVar2->age = 0;
      pmVar2 = (T_message *)&pmVar2->y;
    }
    *(undefined1 *)&pmVar2->age = 0;
    iVar6 = message_kinds[iVar5].speed;
    messages[iVar4].kind = param_1;
    iVar6 = (iVar6 << 0x10) / 0x1e0;
    messages[iVar4].life = message_kinds[iVar5].life;
    messages[iVar4].height = ((int)message_kinds[iVar5].height << 0x10) / 0x1e0;
    messages[iVar4].flags = message_kinds[iVar5].flags;
    uVar3 = cosmetic_random * 0x24a1 + 0x24df;
    cosmetic_random = uVar3 >> 0xd | uVar3 * 0x80000;
    messages[iVar4].speed = iVar6 + cosmetic_random % (uint)(iVar6 / 2);
    messages[iVar4].y = 0;
    messages[iVar4].serial = DAT_006841e8;
    DAT_006841e8 = DAT_006841e8 + 1;
    play_sound(0,0xe3,1);
    uVar3 = parameterize_by_screen_height(messages[iVar4].height);
    if ((uVar3 & 1) != 0) {
      messages[iVar4].height = messages[iVar4].height + 0x88;
    }
    message_count = message_count + 1;
    (&DAT_00683b88)[iVar5] = (&DAT_00683b88)[iVar5] + '\x01';
    sort_messages();
  }
  newest_message = local_d;
  return (byte)local_d;
}

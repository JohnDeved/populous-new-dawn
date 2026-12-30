#include "../original.h"

// 0047acb0
void keep_pointer_on_person(void)

{
  T_object *poVar1;
  int iVar2;
  T_object *poVar3;
  int iVar4;

  if ((session_flags & 0x400000) != 0) {
    poVar3 = (T_object *)0x0;
    if (((hovered_person != 0) && (poVar1 = object_by_id[hovered_person], (poVar1->flags2 & 1) == 0)
        ) && (poVar1->class != 0)) {
      poVar3 = poVar1;
    }
    if (poVar3 != (T_object *)0x0) {
      iVar4 = screen_coord_3_x - (int)DAT_0089c6d9;
      iVar2 = screen_coord_3_y - (int)DAT_0089c6db;
      if (iVar4 < 0) {
        iVar4 = -iVar4;
      }
      if (iVar2 < 0) {
        iVar2 = -iVar2;
      }
      if ((iVar4 < 8) && (iVar2 < 8)) {
        iVar2 = (int)(DAT_0087cac8 / 2) + (int)DAT_0087cac4;
        iVar4 = (int)(DAT_0087caca / 2) + (int)DAT_0087cac6;
        move_mouse_pointer(iVar2,iVar4);
        DAT_0089c6d9 = (short)iVar2;
        DAT_0089c6db = (short)iVar4;
        return;
      }
      session_flags = session_flags & 0xffbfffff;
      return;
    }
    session_flags = session_flags & 0xffbfffff;
  }
  return;
}

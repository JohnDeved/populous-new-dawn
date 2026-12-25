#include "../original.h"

// 0051e6f0
/* A ghost reacts to ghosts and Shamans nearby with an automatic attack order */

char start_ghost_response(T_object *object)

{
  ushort order_index;
  int iVar1;
  char local_7;
  undefined1 local_6 [4];
  undefined1 local_2;
  undefined1 local_1;

  local_7 = '\0';
  iVar1 = engagement_range((T_person *)object);
  if (iVar1 != 0) {
    iVar1 = (iVar1 / 2) * 2;
    local_6 = (undefined1  [4])(CONCAT31(((B3 *)((uint8_t *)&(local_6) + 1))->v,(char)(object->x >> 8)) & 0xfffffffe);
    local_6 = (undefined1  [4])
              (CONCAT22(PART(local_6,2,2),CONCAT11((char)(object->y >> 8),local_6[0])) & 0xfffffeff);
    local_7 = detect_ghost_threat(object,PART(local_6,0,2),iVar1,iVar1);
    if (local_7 != '\0') {
      order_index = allocate_person_order();
      if (order_index != 0) {
        PART(local_6,2,2) = PART(local_6,0,2);
        local_2 = (undefined1)iVar1;
        local_1 = local_2;
        fill_order(order_index,0x15,(uint *)(local_6 + 2),0x20);
        object->flags2 = object->flags2 | 0x10;
        attach_person_order((T_person *)object,order_index,-1);
        share_combat_order((T_person *)object,(uint)order_index);
      }
    }
  }
  return local_7;
}

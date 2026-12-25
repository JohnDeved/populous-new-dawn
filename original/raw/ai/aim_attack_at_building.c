#include "../original.h"

// 004f2e40
/* Move the attack cell to the first building found that is a Tower whose first place holds a
   Firewarrior or Preacher, or of the wanted model */

void aim_attack_at_building(int param_1,uint *param_2)

{
  byte bVar1;
  uint uVar2;
  T_building *pbVar3;
  T_building *object;
  int iVar4;
  ushort local_6;
  undefined2 local_4;
  undefined2 local_2;
  undefined1 uStack_1;

  iVar4 = 0;
  do {
    uVar2 = *param_2;
    if (uVar2 != 0) {
      object = (T_building *)0x0;
      if ((((short)uVar2 != 0) &&
          (pbVar3 = (T_building *)object_by_id[uVar2 & 0xffff], (pbVar3->flags2 & 1) == 0)) &&
         (pbVar3->class != 0)) {
        object = pbVar3;
      }
      if (object != (T_building *)0x0) {
        if (object->model == 4) {
          if (((object->inside != 0) && (object_by_id[(short)object->occupants[0]] != (T_object *)0x0)
              ) && ((bVar1 = object_by_id[(short)object->occupants[0]]->model, bVar1 == 6 ||
                    (bVar1 == 4)))) {
            building_inside_point(object,&local_4);
            local_6 = CONCAT11(uStack_1,PART(local_4,1,1)) & 0xfefe;
            *(ushort *)(param_1 + 0x10) = local_6;
            return;
          }
        }
        else if (*(byte *)(param_1 + 0x23) == object->model) {
          building_inside_point(object,&local_4);
          local_6 = CONCAT11(uStack_1,PART(local_4,1,1)) & 0xfefe;
          *(ushort *)(param_1 + 0x10) = local_6;
          return;
        }
      }
    }
    param_2 = param_2 + 1;
    iVar4 = iVar4 + 1;
    if (9 < iVar4) {
      return;
    }
  } while( true );
}

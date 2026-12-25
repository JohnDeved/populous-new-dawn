#include "../original.h"

// 00466760
/* Clean the seats and swap the first passenger with an order into the driver's seat */

T_object * choose_vehicle_driver(int param_1)

{
  uint *puVar1;
  undefined2 *puVar2;
  ushort uVar3;
  undefined2 uVar4;
  int iVar5;
  T_object *poVar6;
  T_object *poVar7;
  T_object *driver = (T_object *)0x0;
  int iVar8;
  ushort *puVar9;
  int iVar10;
  bool bVar11;

  iVar10 = -1;
  iVar5 = (int)unit_type_array_vehicle[*(byte *)(param_1 + 0x2b)].seats;
  if (*(char *)(param_1 + 0x9e) != '\0') {
    if (0 < iVar5) {
      puVar9 = (ushort *)(param_1 + 0x7a);
      iVar8 = iVar5;
      do {
        if (*puVar9 != 0) {
          poVar7 = object_by_id[*puVar9];
          poVar6 = (T_object *)0x0;
          if (((poVar7->flags2 & 1) == 0) && (poVar7->class != 0)) {
            poVar6 = poVar7;
          }
          if (poVar6 == (T_object *)0x0) {
            *puVar9 = 0;
            *(char *)(param_1 + 0x9e) = *(char *)(param_1 + 0x9e) + -1;
          }
          else if (poVar6->field_0x7e != '\0') {
            *(uint *)(param_1 + 0x92) = *(uint *)(param_1 + 0x92) | 2;
          }
        }
        puVar9 = puVar9 + 1;
        iVar8 = iVar8 + -1;
      } while (iVar8 != 0);
    }
    driver = fill_driver_seat(param_1);
    if (driver != (T_object *)0x0) {
      iVar8 = 0;
      if (0 < iVar5) {
        do {
          bVar11 = iVar10 < 0;
          if (!bVar11) goto LAB_0046686d;
          uVar3 = *(ushort *)(param_1 + 0x7a + iVar8 * 2);
          poVar7 = (T_object *)0x0;
          if (((uVar3 != 0) && (poVar6 = object_by_id[uVar3], (poVar6->flags2 & 1) == 0)) &&
             (poVar6->class != 0)) {
            poVar7 = poVar6;
          }
          if ((poVar7 != (T_object *)0x0) &&
             (((*(short *)(&poVar7->field_0x8b + (uint)(byte)poVar7->field_0xa6 * 2) != 0 &&
               ((poVar7->field_0xa7 != '\x16' ||
                ((uint)*(ushort *)&poVar7->field_0x9f != (int)*(short *)&poVar7->field_0x72)))) ||
              ((poVar7->model == 7 && (poVar7->state == 0x26)))))) {
            iVar10 = iVar8;
          }
          iVar8 = iVar8 + 1;
        } while (iVar8 < iVar5);
      }
      bVar11 = iVar10 < 0;
LAB_0046686d:
      if (iVar10 != 0 && !bVar11) {
        puVar2 = (undefined2 *)(param_1 + 0x7a + iVar10 * 2);
        uVar4 = *(undefined2 *)(param_1 + 0x7a);
        *(undefined2 *)(param_1 + 0x7a) = *puVar2;
        *puVar2 = uVar4;
        driver = object_by_id[*(ushort *)(param_1 + 0x7a)];
        if (object_by_id[*(ushort *)(param_1 + 0x7a)]->route == 0) {
          puVar1 = &object_by_id[*(ushort *)(param_1 + 0x7a)]->flags2;
          *puVar1 = *puVar1 | 0x80000000;
        }
      }
    }
  }
  return driver;
}

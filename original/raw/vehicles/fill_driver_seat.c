#include "../original.h"

// 004668b0
/* Move the first passenger into an empty driver's seat and return the driver */

T_object * fill_driver_seat(int param_1)

{
  undefined2 *puVar1;
  T_object *poVar2;
  short *psVar3;
  int iVar4;

  poVar2 = (T_object *)0x0;
  if (*(char *)(param_1 + 0x9e) != '\0') {
    if ((*(short *)(param_1 + 0x7a) == 0) &&
       (iVar4 = 1, 1 < unit_type_array_vehicle[*(byte *)(param_1 + 0x2b)].seats)) {
      psVar3 = (short *)(param_1 + 0x7c);
      do {
        if (*psVar3 != 0) {
          puVar1 = (undefined2 *)(param_1 + 0x7a + iVar4 * 2);
          *(undefined2 *)(param_1 + 0x7a) = *puVar1;
          *puVar1 = 0;
          break;
        }
        psVar3 = psVar3 + 1;
        iVar4 = iVar4 + 1;
      } while (iVar4 < unit_type_array_vehicle[*(byte *)(param_1 + 0x2b)].seats);
    }
    poVar2 = object_by_id[*(ushort *)(param_1 + 0x7a)];
  }
  return poVar2;
}

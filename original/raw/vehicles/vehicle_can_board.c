#include "../original.h"

// 004666f0
/* Test free seat, readiness and tribe of the first seat */

undefined1 vehicle_can_board(int param_1,T_object *object)

{
  char cVar1;
  undefined1 uVar2;

  uVar2 = 0;
  if (((*(byte *)(param_1 + 0x94) & 1) == 0) &&
     (*(sbyte *)(param_1 + 0x9e) < unit_type_array_vehicle[*(byte *)(param_1 + 0x2b)].seats)) {
    cVar1 = vehicle_boardable((T_object *)param_1);
    if (cVar1 != '\0') {
      if (*(char *)(param_1 + 0x9e) == '\0') {
        uVar2 = 1;
      }
      else if (object_by_id[*(ushort *)(param_1 + 0x7a)]->tribe == object->tribe) {
        return 1;
      }
    }
  }
  return uVar2;
}

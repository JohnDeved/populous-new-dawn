#include "../original.h"

// 00420f80
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Set start and goal for one way round the world; list the cells around the goal */

uint32_t set_path_wrap(byte *param_1,byte param_2)

{
  undefined2 local_4;

  path_nodes[0].in_vehicle = param_1[2];
  path_nodes[1].in_vehicle = param_1[6];
  path_nodes[0].x = *param_1 + 0x1400;
  path_nodes[0].y = param_1[1] + 0x1400;
  path_nodes[1].x = param_1[4] + 0x1400 + *(int *)((uint8_t *)&DAT_00651348 + (uint)param_2 * 10);
  DAT_0065138e = path_nodes[1].x & 0xfffffffe;
  DAT_00651370 = DAT_0065138e - 2;
  path_nodes[1].y = param_1[5] + 0x1400 + *(int *)((uint8_t *)&DAT_0065134c + (uint)param_2 * 10);
  DAT_0065137e = path_nodes[1].y & 0xfffffffe;
  DAT_00651374 = DAT_0065137e - 2;
  DAT_00651378 = local_4;
  DAT_00651388 = DAT_0065137e + 2;
  DAT_0065137a = DAT_00651370;
  DAT_00651382 = local_4;
  DAT_00651384 = DAT_00651370;
  DAT_0065138c = local_4;
  DAT_00651392 = DAT_00651374;
  DAT_00651396 = local_4;
  DAT_006513a2 = DAT_0065138e + 2;
  DAT_00651398 = DAT_0065138e;
  DAT_0065139c = DAT_00651388;
  DAT_006513a0 = local_4;
  DAT_006513a6 = DAT_00651374;
  DAT_006513aa = local_4;
  DAT_006513ac = DAT_006513a2;
  DAT_006513b0 = DAT_0065137e;
  DAT_006513b4 = local_4;
  _DAT_006513b6 = DAT_006513a2;
  DAT_006513ba = DAT_00651388;
  DAT_006513be = local_4;
  return;
}

#include "../original.h"

// 0041b380
/* People on the population meter: counts of five kinds times their weights, plus one */

int population_used(int param_1)

{
  return (int)*(short *)(param_1 + 0xa2b) * (int)(short)person_types[2].population_value +
         (int)*(short *)(param_1 + 0xa2d) * (int)(short)person_types[3].population_value +
         (int)*(short *)(param_1 + 0xa2f) * (int)(short)person_types[4].population_value +
         (int)*(short *)(param_1 + 0xa31) * (int)(short)person_types[5].population_value + 1 +
         (int)*(short *)(param_1 + 0xa33) * (int)(short)person_types[6].population_value;
}

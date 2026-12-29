The Map date control.

## Design

- **Date dock:** step back, a typed date field, step forward, Year / Month / Day, a contested-claims note and Play with 1, 5 or 10 yr/s. Under that is the 1652–today slider with epoch ticks and the contested years hatched. The thumb snaps to each step at the chosen precision. The date field is the only date readout. Then "Jump to" epoch buttons and keyboard hints.

## Props

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `contestedCount` | `number` | no | Contested claims on the Map date. A desktop dock keeps the line of the note at none, so it does not move when a claim starts or ends. |
| `contestedDays` | `Validity[]` | no | The days of the contested areas, drawn as hatched spans on the slider. |
| `day` | `Day` | yes |  |
| `defaultText` | `string` | no | Text the date field starts with instead of the date, checked on the first render. A design board sets it; the app does not. |
| `details` | `ReactNode` | no | The phone sheet only: content under the slider, such as the Pin popup. The sheet shows it when expanded. |
| `epochs` | `Epoch[]` | no | Epochs for Jump to; they are also the slider's ticks. |
| `lastDay` | `Day` | yes |  |
| `nearestBorders` | `((day: Day) => Day \| undefined)` | no | The nearest day with a Boundary version, or `undefined` if none. A typed date that it does not return shows the warning. |
| `onChange` | `(day: Day) => void` | yes |  |
| `onPlay` | `((speed: number) => void)` | no | Play pressed, with the speed in years per second. |
| `sheet` | `{ expanded: boolean; onExpandedChange: (expanded: boolean) => void; }` | no | The phone sheet instead of the dock. |

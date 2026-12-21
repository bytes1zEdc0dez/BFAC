const START_HOUR = 8;
const END_HOUR = 22;
const ROW_HEIGHT = 40;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ROLE_COLORS = {
  "Staff": '#2C89FA', //Blue
  "Intern": '#E47FAE', //Pink
  "Front-Desk Volunteer": '#EEC877', //Yellow
  "Work-Exchange Volunteer": '#6FCA90', //Green
  "Host": '#2D2D8D', //Cobalt
};

const API_URL = 'https://api.npoint.io/aec1bf60d4c4599b0737';
let shifts = [];

function isAdminMode() {
    return (
        document.body?.dataset?.mode === 'admin' &&
        !document.body?.classList?.contains('viewer-mode')
    );
}

function setupForm() {
    const daySelect = document.getElementById('shiftDay');
    if (daySelect) {
        DAYS.forEach((day, index) => {
            daySelect.options[daySelect.options.length] = new Option(day, index);
        });
    }

    const startSelect = document.getElementById('startTime');
    const endSelect = document.getElementById('endTime');
    const timeTrack = document.getElementById('timeTrack');

    if (timeTrack) {
        timeTrack.innerHTML = '';
    }

    for (let h = START_HOUR; h <= END_HOUR; h++) {
        const displayTime = h > 12 ? `${h - 12}:00 PM` : h === 12 ? '12:00 PM' : `${h}:00 AM`;

        if (h < END_HOUR && startSelect) {
            startSelect.options[startSelect.options.length] = new Option(displayTime, h);
        }
        if (h > START_HOUR && endSelect) {
            endSelect.options[endSelect.options.length] = new Option(displayTime, h);
        }

        if (timeTrack) {
            const label = document.createElement('div');
            label.className = 'time-label';
            label.innerText = displayTime;
            timeTrack.appendChild(label);
        }
    }
}
async function loadShiftsFromCloud() {
    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error('Failed to fetch schedule');
        const data = await response.json();

        shifts = Array.isArray(data.shifts) ? data.shifts : [];
        renderSchedule();
    } catch (error) {
        console.error('Error loading schedule from cloud:', error);
    }
}

async function saveShiftsToCloud() {
    if (!isAdminMode()) return;

    try {
        const response = await fetch(API_URL, {
            method: 'POST', // Verify whether your npoint bin expects POST or PUT
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ shifts }),
        });

        if (!response.ok) {
            throw new Error(`Save failed (${response.status})`);
        }
    } catch (error) {
        console.error('Error saving schedule to cloud:', error);
        alert('Could not save changes to the cloud. Use "Download JSON" as a backup.');
    }
}

async function addShift() {
    if (!isAdminMode()) return;

    const name = document.getElementById('empName').value.trim();
    const role = document.getElementById('shiftRole').value;
    const day = parseInt(document.getElementById('shiftDay').value, 10);
    const start = parseInt(document.getElementById('startTime').value, 10);
    const end = parseInt(document.getElementById('endTime').value, 10);

    if (!name) return alert('Please enter an employee name.');
    if (start >= end) return alert('End time must be after start time.');

    const color = ROLE_COLORS[role] || '#787774';

    shifts.push({ id: Date.now(), name, role, day, start, end, color });

    renderSchedule();
    document.getElementById('empName').value = '';
    await saveShiftsToCloud();
}

async function deleteShift(id) {
    if (!isAdminMode()) return;

    shifts = shifts.filter((s) => s.id !== id);
    renderSchedule();
    await saveShiftsToCloud();
}

function downloadScheduleJson() {
    const blob = new Blob([JSON.stringify({ shifts }, null, 2)], {
        type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'schedule.json';
    link.click();
    URL.revokeObjectURL(url);
}

function renderSchedule() {
    const isAdmin = document.body?.dataset?.mode === 'admin' && !document.body?.classList?.contains('viewer-mode');

    for (let i = 0; i < 7; i++) {
        const col = document.getElementById(`day-${i}`);
        if (col) col.innerHTML = '';
    }

    DAYS.forEach((_, dayIndex) => {
        const columnCanvas = document.getElementById(`day-${dayIndex}`);
        if (!columnCanvas) return;

        const dayShifts = shifts
            .filter((s) => s.day === dayIndex)
            .sort((a, b) => a.start - b.start);

        dayShifts.forEach((shift) => {
            const topPos = (shift.start - START_HOUR) * ROW_HEIGHT;
            const duration = shift.end - shift.start;
            const heightSize = duration * ROW_HEIGHT;

            const overlaps = dayShifts.filter(
                (s) => s.id !== shift.id && (shift.start < s.end && shift.end > s.start)
            );

            let width = 96;
            let left = 2;

            if (overlaps.length > 0) {
                const currentOverlapGroup = dayShifts.filter(
                    (s) => (shift.start < s.end && shift.end > s.start)
                );
                width = 96 / currentOverlapGroup.length;
                const laneIndex = currentOverlapGroup.indexOf(shift);
                left = 2 + (laneIndex * width);
            }

            const block = document.createElement('div');
            block.className = 'shift-block';
            block.style.top = `${topPos}px`;
            block.style.height = `${heightSize}px`;
            block.style.backgroundColor = shift.color;
            block.style.width = `${width}%`;
            block.style.left = `${left}%`;

            const details = document.createElement('div');
            details.innerHTML = `<strong>${shift.name}</strong> (${shift.role})<br>${formatHour(shift.start)} - ${formatHour(shift.end)}`;
            block.appendChild(details);

            if (isAdmin) {
                const deleteBtn = document.createElement('button');
                deleteBtn.className = 'delete-btn';
                deleteBtn.type = 'button';
                deleteBtn.textContent = '×';
                deleteBtn.onclick = () => deleteShift(shift.id);
                block.appendChild(deleteBtn);
            }

            columnCanvas.appendChild(block);
        });
    });
}
function formatHour(h) {
    return h > 12 ? `${h-12} PM` : h === 12 ? '12 PM' : `${h} AM`;
}

window.onload = async () => {
    setupForm();
    await loadShiftsFromCloud();
};

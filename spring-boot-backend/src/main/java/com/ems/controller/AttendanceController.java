package com.ems.controller;

import com.ems.entity.Attendance;
import com.ems.entity.Employee;
import com.ems.exception.ResourceNotFoundException;
import com.ems.repository.AttendanceRepository;
import com.ems.repository.EmployeeRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/attendance")
public class AttendanceController {
    private final AttendanceRepository attendanceRepository;
    private final EmployeeRepository employeeRepository;

    public AttendanceController(AttendanceRepository attendanceRepository, EmployeeRepository employeeRepository) {
        this.attendanceRepository = attendanceRepository;
        this.employeeRepository = employeeRepository;
    }

    @PostMapping
    public ResponseEntity<Attendance> markAttendance(@RequestBody Map<String, Object> body) {
        Long empId = Long.valueOf(String.valueOf(body.get("employee_id")));
        LocalDate date = LocalDate.parse(String.valueOf(body.get("attendance_date")));
        Employee emp = employeeRepository.findById(empId)
            .orElseThrow(() -> new ResourceNotFoundException("Employee not found: " + empId));

        Attendance record = attendanceRepository.findByEmployeeIdAndAttendanceDate(empId, date)
            .orElseGet(Attendance::new);
        record.setEmployee(emp);
        record.setAttendanceDate(date);
        record.setCheckIn(String.valueOf(body.getOrDefault("check_in", "")));
        record.setCheckOut(String.valueOf(body.getOrDefault("check_out", "")));
        record.setStatus(Attendance.AttendanceStatus.valueOf(String.valueOf(body.get("status"))));

        return ResponseEntity.status(HttpStatus.CREATED).body(attendanceRepository.save(record));
    }

    @GetMapping
    public List<Attendance> getAll() {
        return attendanceRepository.findAll();
    }

    @GetMapping("/employee/{employeeId}")
    public Map<String, Object> getByEmployee(@PathVariable Long employeeId) {
        List<Attendance> records = attendanceRepository.findByEmployeeIdOrderByAttendanceDateDesc(employeeId);
        long present = records.stream().filter(r -> r.getStatus() == Attendance.AttendanceStatus.PRESENT).count();
        long half = records.stream().filter(r -> r.getStatus() == Attendance.AttendanceStatus.HALF_DAY).count();
        double pct = records.isEmpty() ? 0.0 : Math.round(((present + half * 0.5) / records.size()) * 1000.0) / 10.0;
        return Map.of("records", records, "attendancePercentage", pct);
    }

    @GetMapping("/date/{date}")
    public List<Attendance> getByDate(@PathVariable String date) {
        return attendanceRepository.findByAttendanceDateOrderByEmployeeIdAsc(LocalDate.parse(date));
    }
}
